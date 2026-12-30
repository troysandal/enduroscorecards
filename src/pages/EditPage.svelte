<script lang="ts">
  import SafeAreaTop from "../components/SafeAreaTop.svelte"
  import EditHeader from "../components/EditHeader.svelte"
  import RaceDetails from "../components/RaceDetails.svelte";
  import TimeKeeperEnduro from "../components/TimeKeeperEnduro.svelte"
  import SprintEnduro from "../components/SprintEnduro.svelte"
  import ScoreCardPhoto from "../components/ScoreCardPhoto.svelte"
  import SidePhoto from "../components/SidePhoto.svelte"
  import NumberPad from "../components/NumberPad.svelte"
  import KeypadBar from "../components/KeypadBar.svelte"
  import TimeKeeperFooter from "../components/TimeKeeperFooter.svelte"
  import SprintFooter from "../components/SprintFooter.svelte"
  import ScanProgressSheet from "../components/ScanProgressSheet.svelte"
  import ShareCardPreview from "../components/ShareCardPreview.svelte"
  import ProgressSheet from "../components/ProgressSheet.svelte"
  import { composeFeedback, feedbackAttachments, feedbackHref, getFeedbackInfo } from "../lib/feedback"
  import { resetCacheFolder, copyToCache, writeCacheFile } from "../lib/share/cacheFile"
  import { PHOTO_DIRECTORY } from "../lib/photos"
  import type { MailAttachment } from "@capawesome/capacitor-mail-composer"
  import { renderScoreCard } from "../lib/share/scoreCardImage"
  import { scoreCardFileName } from "../lib/share/scoreCardFileName"
  import { shareImage } from "../lib/share/shareImage"
  import { alertDialog } from "../lib/dialogs.svelte"
  import { addRow, canDeleteRow, deleteFocusedRow, resetCard, ROW_NOUN } from "../lib/rowActions"
  import { type Race } from "../models/race"
  import { createViewModel } from "../viewModels/viewModels.svelte"
  import { keyboardState } from "../lib/keyboardState.svelte"
  import { MediaQuery } from "svelte/reactivity"
  import { numberPadShowing, WIDE_QUERY } from "../lib/numberPad.svelte"
  import { keepFocusedVisible } from "../lib/keepFocusedVisible"
  import { onDestroy, tick } from "svelte"
  import { config } from "../lib/env"

  interface Props {
    race: Race;
    onSave: (race: Race) => void;
    onBack: () => void;
    /** Delete this card: confirms, then leaves the page. */
    onDelete: (id: string, name: string) => void;
    onHelp: () => void;
    isDirty?: boolean;
  }

  let { race: initialRace, onSave, onBack, onDelete, onHelp, isDirty = $bindable(false) }: Props = $props();
  let viewModel = $derived(createViewModel(initialRace));
  // The photo viewer and scan flow live here, not in the keypad's bar: opening the viewer closes the
  // keypad, and the viewer must outlive it. The bar's Photo button and the header menu call it.
  let photo: ReturnType<typeof ScoreCardPhoto> | undefined = $state()

  const noun = $derived(ROW_NOUN[viewModel.kind])
  const photoButton = $derived(viewModel.race.imagePath ? "view" : photo?.canScan() ? "scan" : null)

  $effect(() => {
    isDirty = viewModel.isDirty
  })

  const wide = new MediaQuery(WIDE_QUERY)

  function handleSave() {
    viewModel.save(onSave)
  }

  // Share and Preview draw the card as it is on screen. One at a time: a second tap while the image
  // is being made or the share sheet is up does nothing.
  type CardImage = { image: Blob; fileName: string; title: string }
  let preview: CardImage | undefined = $state()
  let busy = false
  // Drawing takes a moment: if the page was left meanwhile, don't open anything over the next one.
  let left = false
  onDestroy(() => { left = true })

  async function withCardImage(use: (card: CardImage) => unknown) {
    if (busy) return
    busy = true
    try {
      const race = viewModel.race
      const fileName = scoreCardFileName(race)
      const title = race.name.trim() || "Score card"
      let image: Blob
      try {
        image = await renderScoreCard(race)
      } catch (error) {
        console.warn("Could not draw the score card", error)
        if (!left) await alertDialog({ title: "Share failed", message: "The score card image could not be made." })
        return
      }
      if (!left) await use({ image, fileName, title })
    } finally {
      busy = false
    }
  }

  const share = ({ image, fileName, title }: CardImage) => shareImage(image, fileName, title)

  // Feedback through the native composer: the card as JSON, the card as an image and its photo go in as
  // attachments. Making them takes a moment, so a progress sheet shows if it takes longer than SPINNER_DELAY
  // (a quick phone never flashes it). Cancelling it, or leaving the page, drops the mail.
  const SPINNER_DELAY = 300
  let mailProgress = $state(false)
  let mailRun: { cancelled: boolean } | undefined

  function cancelFeedback() {
    if (mailRun) mailRun.cancelled = true
    mailProgress = false
  }

  /** An attachment that couldn't be made is left out, not a reason to lose the feedback. */
  async function optional(what: string, make: () => Promise<MailAttachment>): Promise<MailAttachment[]> {
    try {
      return [await make()]
    } catch (error) {
      console.warn(`could not attach ${what}`, error)
      return []
    }
  }

  async function sendFeedback() {
    if (busy) return
    busy = true
    const run = { cancelled: false }
    mailRun = run
    const timer = setTimeout(() => { if (!run.cancelled && !left) mailProgress = true }, SPINNER_DELAY)
    const race = viewModel.race
    const info = await getFeedbackInfo()
    try {
      await resetCacheFolder("mail")
      const attachments = [
        ...feedbackAttachments(info, race),
        ...(await Promise.all([
          optional("the card image", async () => {
            const path = await writeCacheFile(await renderScoreCard(race), `mail/${scoreCardFileName(race)}`)
            return { path }
          }),
          race.imagePath
            ? optional("the photo", async () => {
                const name = race.imagePath!.split("/").pop()!
                return { path: await copyToCache(race.imagePath!, PHOTO_DIRECTORY, `mail/photo-${name}`) }
              })
            : Promise.resolve([]),
        ])).flat(),
      ]
      if (run.cancelled || left) return
      mailProgress = false
      await composeFeedback(attachments, feedbackHref(info, race))
    } catch (error) {
      // Whatever went wrong, the feedback still goes out, as the plain mailto: link.
      console.warn("could not prepare the feedback mail", error)
      if (!run.cancelled && !left) window.location.href = feedbackHref(info, race)
    } finally {
      clearTimeout(timer)
      mailProgress = false
      mailRun = undefined
      busy = false
    }
  }

  async function sharePreview() {
    if (busy || !preview) return
    busy = true
    try {
      await share(preview)
    } finally {
      busy = false
    }
  }

  // Keyboard up (time keeper and sprint): the score footer gives up its space, and so does
  // the details panel, but only while the focus is in the list. Name, Rider Minute and
  // Format live in that panel, so it must stay while one of them is focused.
  // Hidden with CSS, not removed, so no component state is lost.
  // listFocused is read from wherever focus lands next. Don't pair it with the list's focusout:
  // sheets render inside the list, and WebKit fires no focusout when a focused element is removed.
  let listSection: HTMLElement | undefined = $state()
  let listFocused = $state(false)
  const hideSummary = $derived(keyboardState.open)
  const hideDetails = $derived(keyboardState.open && listFocused)

  // The layout changes when the keyboard comes and goes (viewport height, collapsed panels),
  // which can leave the tapped input out of view: put it back. Again on each resize while
  // the keyboard is up, because the web view settles in steps.
  $effect(() => {
    keyboardState.open
    tick().then(() => keepFocusedVisible())
  })
  $effect(() => {
    if (!keyboardState.open) return
    const settle = () => keepFocusedVisible()
    window.addEventListener("resize", settle)
    window.visualViewport?.addEventListener("resize", settle)
    return () => {
      window.removeEventListener("resize", settle)
      window.visualViewport?.removeEventListener("resize", settle)
    }
  })
</script>

<svelte:document onfocusin={(e) => (listFocused = !!listSection?.contains(e.target as Node))} />

<div class="h-app flex flex-col bg-background max-w-[max(42rem,672px)] wide:max-w-none w-full mx-auto overflow-hidden short:overflow-y-auto safe-x
    wide:grid wide:overflow-hidden wide:grid-cols-[calc(50vw-var(--safe-left))_minmax(0,1fr)] wide:grid-rows-[auto_auto_auto_minmax(0,1fr)]">
  <div class="shrink-0 wide:col-span-2 wide:row-start-1">
  <SafeAreaTop color="var(--header)" />
  <EditHeader
    {viewModel}
    {onBack}
    onSave={handleSave}
    canScan={!!photo?.canScan()}
    onPhoto={() => photo?.showOrTake()}
    onShare={() => withCardImage(share)}
    onPreview={() => withCardImage((card) => { preview = card })}
    {onHelp}
    onFeedback={sendFeedback}
    onReset={() => resetCard(viewModel)}
    onDelete={() => onDelete(viewModel.race.id, viewModel.race.name)}
  />
  </div>
  <div class="shrink-0 wide:col-start-2 wide:row-start-3" class:hidden={hideDetails} data-cy="race-details-wrap">
    <RaceDetails bind:race={viewModel.race} />
  </div>

  <section
    bind:this={listSection}
    class="flex-1 overflow-hidden border-b border-border bg-card short:flex-none short:h-96
      wide:h-auto wide:col-start-1 wide:row-start-2 wide:row-span-3 wide:border-b-0 wide:border-r wide:pb-(--safe-bottom)"
  >
    {#if viewModel.kind === "time_keeper"}
      <TimeKeeperEnduro bind:viewModel={viewModel} />
    {:else if viewModel.kind === "sprint"}
      <SprintEnduro bind:viewModel={viewModel} />
    {/if}
  </section>

  <section
    class="{wide.current ? '' : 'safe-bottom'} shrink-0 bg-card border-t-2 border-foreground/10 px-4 pt-4
      wide:col-start-2 wide:row-start-2 wide:border-t-0 wide:border-b wide:pt-2 wide:pb-2"
    class:hidden={hideSummary}
    data-cy="summary"
  >
    <p class="hidden md:block wide:hidden text-xs text-muted-foreground uppercase tracking-wider mb-3 font-600">Summary</p>
    {#if viewModel.kind === "time_keeper"}
      <TimeKeeperFooter {viewModel} />
    {:else if viewModel.kind === "sprint"}
      <SprintFooter {viewModel} />
    {/if}
  </section>

  <!-- Two panes only: the card's photo fills the keypad's place, to check the rows against. Hidden, not
       removed, while a keyboard is up, so the photo doesn't load again. -->
  {#if wide.current}
    <div class="col-start-2 row-start-4 min-h-0" class:hidden={numberPadShowing() || keyboardState.open}>
      <SidePhoto
        imagePath={viewModel.race.imagePath}
        canAdd={!!photo?.canScan()}
        onView={() => photo?.showOrTake()}
        onAdd={() => photo?.add()}
      />
    </div>
  {/if}
</div>

<ScoreCardPhoto bind:this={photo} {viewModel} />

<NumberPad>
  <KeypadBar
    {noun}
    canDelete={canDeleteRow(viewModel)}
    {photoButton}
    onAdd={() => addRow(viewModel)}
    onDelete={() => deleteFocusedRow(viewModel)}
    onReset={() => resetCard(viewModel)}
    onPhoto={() => photo?.showOrTake()}
  />
</NumberPad>

{#if preview}
  <ShareCardPreview image={preview.image} onShare={sharePreview} onClose={() => { preview = undefined }} />
{/if}

{#if mailProgress}
  <ProgressSheet
    title="Preparing email"
    message="Attaching your score card…"
    dataCy="mail-progress"
    cancelCy="mail-cancel"
    onCancel={cancelFeedback}
  />
{/if}

{#if config.enableScanner && viewModel.scanning}
  <ScanProgressSheet onCancel={() => viewModel.cancelScan()} />
{/if}
