<script lang="ts">
  import logo from './assets/icon.png';
  import HomePage from './pages/HomePage.svelte';
  import EditPage from './pages/EditPage.svelte';
  import RecoveryPage from './pages/RecoveryPage.svelte';
  import RacePickerModal from './components/RacePickerModal.svelte';
  import { newRaceId, type Race, type RaceType } from './models/race';
  import { SprintTest, SprintTestTime } from './models/sprint';
  import { CheckpointTypes, riderMinuteNumber } from './models/timekeeper';
  import { TimeKeeperEnduro as EnduroTK, SprintEnduro as EnduroSP } from './models/race';
  import { onMount, tick } from 'svelte';
  import { App as CapApp } from '@capacitor/app';
  import { Capacitor } from '@capacitor/core';
  import {
    loadDB,
    readHelpShown,
    saveDB,
    startFresh,
    type Database,
    type LoadProblem,
  } from './db/database';
  import { clearDraft, saveDraft, takeDraft } from './db/draft';
  import { installAndroidBackButton } from './lib/backButton';
  import { initMail } from './lib/mail.svelte';
  import { initTips, tips } from './lib/tips.svelte';
  import { transitionPage } from './lib/pageTransition';
  import ConfirmHost from './components/ConfirmHost.svelte';
  import HelpSheet from './components/HelpSheet.svelte';
  import WelcomeSheet from './components/WelcomeSheet.svelte';
  import { confirmDialog } from './lib/dialogs.svelte';
  import { pruneRaceImages, deleteRaceImages } from './lib/photos';
  import { TimeCardScanner } from 'timecard-scanner';
  import { config } from './lib/env';
  import { todayRaceDate } from './lib/raceDate';

  type Page = 'home' | 'sprint' | 'timekeeper';

  let items = $state<Race[]>([]);
  let editingId = $state<string | null>(null);
  let page = $state<Page>('home');
  let showTypePicker = $state(false);
  let showWelcome = $state(false);
  /** The help sheet is open, for this type of card. Leaving the card closes it. */
  let helpFor = $state<RaceType | null>(null);
  /** The card types whose help has opened by itself. Set once the database is read. */
  let helpShown = readHelpShown();
  let editingItem = $derived(items.find((i) => i.id === editingId));
  let isLoading = $state(true);
  /** Why the database can't be used. Nothing is saved while this is set, or it would be replaced. */
  let loadProblem = $state<LoadProblem | null>(null);
  let editDirty = $state(false);
  let editPage = $state<ReturnType<typeof EditPage>>();
  /** The open card with the unsaved edits of its draft, until it is saved or closed. */
  let restored = $state<Race | null>(null);

  const editHash = (id: string) => `#/edit/${id}`;

  // The open card, once its delete is confirmed: it is removed after the page has gone Home.
  let deletingOpenId: string | null = null;

  // Only called from popstate, i.e. when leaving the Edit page via history.
  // editDirty can be stale after EditPage unmounts, so check page too.
  const confirmLeave = async () =>
    page === 'home' ||
    !editDirty ||
    deletingOpenId !== null ||
    (await confirmDialog({
      title: 'Discard changes?',
      message: 'You have unsaved changes. Are you sure you want to discard them?',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      destructive: true,
    }));

  const showHome = () => {
    page = 'home';
    editingId = null;
    editDirty = false;
    helpFor = null;
    restored = null;
    void clearDraft();
  };

  const showEdit = (id: string, edited: Race | null = null) => {
    const item = items.find((i) => i.id === id);
    if (!item) {
      return false;
    }
    editingId = id;
    restored = edited;
    helpFor = null;
    page = pageForType(item.raceType);
    return true;
  };

  const pushEdit = (id: string) => {
    history.pushState({ page: 'edit', id }, '', editHash(id));
  };

  // Navigation events are handled strictly one at a time, in order. The discard dialog is
  // asynchronous (window.confirm used to block the page), so a second popstate can arrive while
  // it is open; handling that at once would let the dialog's answer act on a page the history
  // has already moved away from.
  let popQueue: Promise<void> = Promise.resolve();
  const handlePopState = (event: PopStateEvent) => {
    popQueue = popQueue.then(() => processPopState(event)).catch((error) => console.error(error));
  };

  const processPopState = async (event: PopStateEvent) => {
    const id: string | undefined = event.state?.id;
    if (!id) {
      // Navigated to Home
      if (page === 'home') {
        return;
      }
      // The dialog is asynchronous, and by the time it is answered a second popstate may
      // already have taken us Home, so check again afterwards.
      if (await confirmLeave()) {
        const leavingId = editingId;
        await transitionPage('pop', showHome);
        if (leavingId && leavingId === deletingOpenId) {
          deletingOpenId = null;
          await handleDelete(leavingId);
        } else if (leavingId) {
          // Photos taken during a discarded edit were never saved; keep only the one the saved race points at.
          await pruneRaceImages(leavingId, items.find((i) => i.id === leavingId)?.imagePath);
        }
      } else if (editingId) {
        // popstate can't be cancelled, so put the Edit entry back
        pushEdit(editingId);
      }
    } else if (!items.some((i) => i.id === id)) {
      history.replaceState({ page: 'home' }, '', '#/');
      showHome();
    } else {
      await transitionPage('push', () => showEdit(id));
    }
  };

  onMount(() => {
    history.scrollRestoration = 'manual';
    window.addEventListener('popstate', handlePopState);
    installAndroidBackButton();
    initMail();
    // Each platform sends both of these. Listen only to its first: two writes at once could mix.
    if (Capacitor.getPlatform() === 'android') {
      void CapApp.addListener('pause', keepDraft);
    } else {
      void CapApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) {
          void keepDraft();
        }
      });
    }

    void start();

    return () => window.removeEventListener('popstate', handlePopState);
  });

  const start = async () => {
    if (config.enableScanner) {
      try {
        await TimeCardScanner.isAvailable();
      } catch (error) {
        console.warn('could not ask whether the scanner is available', error);
      }
    }
    await load();
  };

  /** At launch, and again for each Try again on the recovery page. */
  const load = async () => {
    const loaded = await loadDB();
    if (loaded.status === 'ok') {
      openDatabase(loaded.db, loaded.firstLaunch, await takeDraft(loaded.db.races));
    } else {
      loadProblem = loaded.status;
    }
    isLoading = false;
    if (restored) {
      await tick();
      await keepDraft();
    }
  };

  const handleStartFresh = async () => {
    openDatabase(await startFresh(), false);
    await clearDraft();
  };

  /**
   * Keeps the open card's unsaved edits in a file, or deletes that file when there are none. The phone can
   * close the app whenever another app is in front, without a warning, so this runs as the app goes there.
   */
  const keepDraft = async () => {
    // Until the database is open, a draft on the phone may still be needed
    if (isLoading || loadProblem) {
      return;
    }
    const edited = page === 'home' ? null : editPage?.unsavedRace();
    if (edited && editingItem) {
      await saveDraft(edited, editingItem);
    } else {
      await clearDraft();
    }
  };

  /** Shows the app. Runs once: from here on there is a database that may be saved. */
  const openDatabase = (db: Database, firstLaunch: boolean, draft: Race | null = null) => {
    items = db.races;
    helpShown = db.helpShown;
    initTips(db.hasTipped, save);
    const openId = draft?.id ?? location.hash.match(/^#\/edit\/(.+)$/)?.[1];
    history.replaceState({ page: 'home' }, '', '#/');
    if (openId && showEdit(openId, draft)) {
      pushEdit(openId);
    } else {
      showWelcome = firstLaunch;
    }
    loadProblem = null;
  };

  const handleAdd = () => {
    showTypePicker = true;
  };

  const save = async () => {
    await saveDB({ races: items, hasTipped: tips.hasTipped, helpShown });
  };
  const newTimeKeeper = (): EnduroTK => {
    const result = new EnduroTK(1);
    result.checkpoints.push({
      type: CheckpointTypes.Secret,
      minute: riderMinuteNumber(result),
      seconds: 30,
      drop: false,
    });
    return result;
  };
  // @todo - shouldn't we be using race.ts SprintXxx types instead?
  const newSprint = (): EnduroSP => {
    const result = new EnduroSP();
    result.tests.push(
      new SprintTest(new SprintTestTime(NaN, NaN, NaN), new SprintTestTime(NaN, NaN, NaN)),
    );
    return result;
  };

  const handleSelectType = async (type: RaceType) => {
    if (opening) {
      return;
    }
    opening = true;
    try {
      await createAndOpen(type);
    } finally {
      opening = false;
    }
  };

  const createAndOpen = async (type: RaceType) => {
    const id = newRaceId();
    const name = `Untitled ${type === 'sprint' ? 'Sprint' : 'Time Keeper'}`;
    const createdAt = new Date();
    const raceDate = todayRaceDate();

    const newItem: Race =
      type === 'time_keeper'
        ? { id, raceType: type, name, createdAt, raceDate, timeCard: newTimeKeeper() }
        : { id, raceType: type, name, createdAt, raceDate, timeCard: newSprint() };

    items.push(newItem);
    await save();
    pushEdit(newItem.id);
    await transitionPage('push', () => {
      showEdit(newItem.id);
      showTypePicker = false;
    });
    showFirstHelp(newItem);
  };

  /** Opens the help by itself on the first new card of a type, if that card is still open. */
  const showFirstHelp = ({ id, raceType }: Race) => {
    // Back during the slide changes the history entry at once, but editingId only when Home shows.
    if (helpShown[raceType] || editingId !== id || history.state?.id !== id) {
      return;
    }
    helpFor = raceType;
    helpShown[raceType] = true;
    // If this fails, the worst is that the help opens once more.
    save().catch((error) => console.warn('could not save that the help was shown', error));
  };

  const pageForType = (type: RaceType) => {
    if (type === 'sprint') {
      return 'sprint';
    }
    return 'timekeeper';
  };

  // True from the tap until the slide has swapped the page. The swap is no longer synchronous,
  // so without this a double tap would push two history entries.
  let opening = false;
  const handleEdit = (id: string) => {
    if (opening || !items.some((i) => i.id === id)) {
      return;
    }
    opening = true;
    pushEdit(id);
    transitionPage('push', () => showEdit(id))
      .catch((error) => console.error(error))
      .finally(() => {
        opening = false;
      });
  };

  const handleDelete = async (id: string) => {
    // No confirm here: Home's long-press menu is already a deliberate second step.
    items = items.filter((i) => i.id !== id);
    await save();
    await deleteRaceImages(id);
  };

  // Delete from the Edit page: confirm, leave through history like Back does, then remove the card.
  // The confirm waits its turn in the popstate queue, so a browser Back while it is up is handled
  // after the answer: once the card is gone there is nothing left to ask "Discard changes?" about.
  let deleteAsked = false; // a second tap would queue a second confirm
  const handleDeleteOpen = (id: string, name: string) => {
    if (deleteAsked) {
      return;
    }
    deleteAsked = true;
    popQueue = popQueue
      .then(() => confirmAndDelete(id, name))
      .catch((error) => console.error(error))
      .finally(() => {
        deleteAsked = false;
      });
  };

  const confirmAndDelete = async (id: string, name: string) => {
    const confirmed = await confirmDialog({
      title: 'Delete score card?',
      message: `Are you sure you want to delete "${name || 'Untitled'}"? This can't be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    if (history.state?.id === id) {
      deletingOpenId = id;
      history.back();
    } else {
      // Browser Back left Edit while the confirm was up: there is no entry to go back from.
      await transitionPage('pop', showHome);
      await handleDelete(id);
    }
  };

  const handleSave = async (updated: Race) => {
    restored = null; // first, or the page would start again from the draft when the card changes
    items = items.map((item) => (item.id === updated.id ? updated : item));
    await save();
    await keepDraft();
    await pruneRaceImages(updated.id, updated.imagePath);
  };

  // Navigation goes through history; handlePopState does the guard + page switch.
  const handleBack = () => {
    history.back();
  };
</script>

<svelte:head>
  <link rel="apple-touch-icon" href={logo} />
</svelte:head>

<!-- Blank until the database is read. It takes so little time that a loading screen only flickers. -->
{#if !isLoading}
  {#if loadProblem}
    <RecoveryPage problem={loadProblem} onRetry={load} onStartFresh={handleStartFresh} />
  {:else if page === 'home'}
    <HomePage {items} onAdd={handleAdd} onEdit={handleEdit} onDelete={handleDelete} />
  {:else if (page === 'sprint' || page === 'timekeeper') && editingItem?.raceType}
    <EditPage
      bind:this={editPage}
      race={editingItem}
      edited={restored ?? undefined}
      onBeforePhoto={keepDraft}
      onSave={handleSave}
      onBack={handleBack}
      onDelete={handleDeleteOpen}
      onHelp={() => {
        helpFor = editingItem.raceType;
      }}
      bind:isDirty={editDirty}
    />
  {/if}

  {#if showTypePicker}
    <RacePickerModal
      onSelect={handleSelectType}
      onClose={() => {
        showTypePicker = false;
      }}
    />
  {/if}

  {#if helpFor}
    <HelpSheet
      raceType={helpFor}
      onClose={() => {
        helpFor = null;
      }}
    />
  {/if}

  {#if showWelcome}
    <WelcomeSheet
      onClose={() => {
        showWelcome = false;
      }}
    />
  {/if}
{/if}

<!-- The web confirm/alert dialog (native builds show the system dialog instead). -->
<ConfirmHost />

<style>
  :global(body) {
    -webkit-user-select: none;
    user-select: none;
  }
</style>
