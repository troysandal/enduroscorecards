// Tips: the store side of the Tip Me! sheet, iOS and Android only. The web never calls the
// store and only keeps hasTipped. The only file that talks to the purchase plugin.
//
// Two rules shape it:
// - Save hasTipped before closing a tip with the store. Until it is closed the store keeps handing it
//   back, so a crash or a failed save can't lose it: cleanUp() finishes the job later.
// - One store call at a time. The Android plugin shares one connection and closes it after each call,
//   so overlapping calls can break each other. The exported functions queue; the ones they are built
//   from don't, because a job that queued another and waited for it would wait forever.
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { NativePurchases, PURCHASE_TYPE, type Transaction } from '@capgo/native-purchases';
import { createQueue } from './queue';

/** The same IDs in App Store Connect and Play Console, in the order they are shown. Labels are for a product with no name. */
const TIPS = [
  { id: 'com.troysandal.enduroscorecards.tip.small', label: 'Small tip' },
  { id: 'com.troysandal.enduroscorecards.tip.large', label: 'Large tip' },
];

export interface Tip {
  id: string;
  /** The product's name in the store, so the button matches the store's payment sheet. */
  label: string;
  /** As the store formats it, in the user's own currency. */
  price: string;
}

export type BuyResult = 'thanks' | 'cancelled' | 'pending' | 'failed';
export type RestoreResult = 'restored' | 'none' | 'failed';

export const tips = $state({
  hasTipped: false,
  /** Empty until the store has answered, so also on the web and offline. */
  products: [] as Tip[],
  /** The ID of the tip being bought. */
  buying: null as string | null,
  restoring: false,
});

const enqueue = createQueue();

/** Saves the database. Set by initTips, before anything here can record a tip. */
let save: () => Promise<void>;

const isAndroid = () => Capacitor.getPlatform() === 'android';
const isOurs = (transaction: Transaction) =>
  TIPS.some((tip) => tip.id === transaction.productIdentifier);
const isRefunded = (transaction: Transaction) => transaction.revocationDate !== undefined;
/** Android lists tips still waiting for payment too. "1" is Play Billing's PURCHASED. */
const isPaid = (transaction: Transaction) => !isAndroid() || transaction.purchaseState === '1';

/**
 * Call once, when the database has loaded. While it can't be read this is never called, so a tip
 * paid meanwhile stays open with the store and is recorded later.
 */
export function initTips(hasTipped: boolean, saveDatabase: () => Promise<void>): void {
  tips.hasTipped = hasTipped;
  save = saveDatabase;
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  const refresh = () => {
    void cleanUp();
    void loadTips();
  };
  refresh();
  void CapApp.addListener('resume', refresh);
}

let loading: Promise<void> | null = null;
/** Gets the tips and their prices. Does nothing once it has them all, so call it whenever they may be needed. */
export function loadTips(): Promise<void> {
  if (!Capacitor.isNativePlatform() || tips.products.length === TIPS.length) {
    return Promise.resolve();
  }
  loading ??= enqueue(fetchTips)
    .catch((error) => console.warn('could not load the tips', error))
    .finally(() => {
      loading = null;
    });
  return loading;
}

async function fetchTips(): Promise<void> {
  const { products } = await NativePurchases.getProducts({
    productIdentifiers: TIPS.map((tip) => tip.id),
    productType: PURCHASE_TYPE.INAPP,
  });
  // The stores promise neither the order nor one entry per ID. A tip they don't know is left out.
  const found = TIPS.flatMap((tip) => {
    const product = products.find((p) => p.identifier === tip.id);
    return product
      ? [{ id: tip.id, label: product.title || tip.label, price: product.priceString }]
      : [];
  });
  if (found.length) {
    tips.products = found;
  }
}

let cleaning: Promise<void> | null = null;
/** The product IDs of the paid tips the current clean-up finds, so a tap waiting for it doesn't sell the same tip twice. */
let foundByCleanUp: Set<string> | null = null;
/** Records and closes tips the store still holds open: approved later (Ask to Buy, slow cards) or cut off by a crash. */
export function cleanUp(): Promise<void> {
  if (!Capacitor.isNativePlatform() || tips.buying) {
    return Promise.resolve();
  }
  if (cleaning) {
    return cleaning;
  }
  const found = new Set<string>();
  foundByCleanUp = found;
  cleaning = enqueue(() => settleOpenTips(found))
    .then(
      () => {},
      (error) => console.warn('could not check for open tips', error),
    )
    .finally(() => {
      cleaning = foundByCleanUp = null;
    });
  return cleaning;
}

/** True if one of them was a paid tip. Adds the product IDs of those to `found`. */
async function settleOpenTips(found = new Set<string>()): Promise<boolean> {
  for (const transaction of await getOpenTips()) {
    await settle(transaction);
    if (!isRefunded(transaction)) {
      found.add(transaction.productIdentifier);
    }
  }
  return found.size > 0;
}

async function getOpenTips(): Promise<Transaction[]> {
  if (isAndroid()) {
    return (await getTips()).filter((tip) => isPaid(tip) && !tip.isAcknowledged);
  }
  return (await NativePurchases.getUnfinishedTransactions()).transactions.filter(isOurs);
}

/** Records a tip, then closes it. Left open if it can't be saved. Never throws: the tip is already paid. */
async function settle(transaction: Transaction): Promise<void> {
  if (!isRefunded(transaction) && !(await recordTip())) {
    return;
  }
  try {
    // Android: this acknowledges the tip. It isn't consumed, or Google would forget it and there would
    // be nothing to restore. closeEarlierTip() consumes it when the same tip is bought again.
    await NativePurchases.finishTransaction({ transactionId: transaction.transactionId });
  } catch (error) {
    console.warn('could not close the tip', error);
  }
}

/** False if it isn't saved. hasTipped is set all the same, until the app closes. */
async function recordTip(): Promise<boolean> {
  tips.hasTipped = true;
  try {
    await save();
    return true;
  } catch (error) {
    console.warn('could not save the tip', error);
    return false;
  }
}

/** Never rejects. Null: ignored, because something else is in progress. */
export async function buyTip(id: string): Promise<BuyResult | null> {
  if (tips.buying || tips.restoring) {
    return null;
  }
  tips.buying = id;
  const found = foundByCleanUp;
  try {
    // A clean-up that was running at the tap may have found this very tip, approved while the app was away.
    // If it couldn't save it, the tip is still open and a later clean-up will.
    return await enqueue(async () => (found?.has(id) ? 'thanks' : buy(id)));
  } catch (error) {
    console.warn('could not buy the tip', error);
    return 'failed';
  } finally {
    tips.buying = null;
  }
}

async function buy(id: string, isRetry = false): Promise<BuyResult> {
  if (isAndroid()) {
    const result = await closeEarlierTip(id);
    if (result) {
      return result;
    }
  }
  let transaction: Transaction;
  try {
    transaction = await NativePurchases.purchaseProduct({
      productIdentifier: id,
      productType: PURCHASE_TYPE.INAPP,
      autoAcknowledgePurchases: false,
    });
  } catch (error) {
    // Android rejects with a code, iOS only with a message
    const { code, message } = error as { code?: string; message?: string };
    if (code === 'USER_CANCELED' || message === 'User cancelled') {
      return 'cancelled';
    }
    if (code === 'PURCHASE_PENDING' || message === 'Transaction pending') {
      return 'pending';
    }
    if (code === 'ITEM_ALREADY_OWNED' && !isRetry) {
      return buy(id, true);
    }
    throw error;
  }
  await settle(transaction);
  return 'thanks';
}

/** Android sells a tip again only once the earlier one is consumed. Returns a result when there is nothing to buy. */
async function closeEarlierTip(id: string): Promise<BuyResult | null> {
  for (const earlier of await getTips()) {
    if (earlier.productIdentifier !== id) {
      continue;
    }
    if (!isPaid(earlier)) {
      return 'pending';
    }
    if (!earlier.isAcknowledged) {
      // Paid, but never recorded: this is the tip, so don't charge again
      await settle(earlier);
      return 'thanks';
    }
    // Consuming it erases Google's record. On a new phone that is the only one, so save ours first.
    if (!(await recordTip())) {
      return 'failed';
    }
    await NativePurchases.consumePurchase({
      purchaseToken: earlier.purchaseToken ?? earlier.transactionId,
    });
  }
  return null;
}

/** The tips in the store's purchase history. */
async function getTips(): Promise<Transaction[]> {
  // Without a type, Android asks for subscriptions too, and fails if that fails. So does its
  // getUnfinishedTransactions(), which takes no type: getOpenTips() uses this instead.
  const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
  return purchases.filter(isOurs);
}

/** Never rejects. Null: ignored, because something else is in progress. */
export async function restoreTips(): Promise<RestoreResult | null> {
  if (tips.buying || tips.restoring) {
    return null;
  }
  tips.restoring = true;
  try {
    return await enqueue(restore);
  } catch (error) {
    console.warn('could not restore tips', error);
    return 'failed';
  } finally {
    tips.restoring = false;
  }
}

async function restore(): Promise<RestoreResult> {
  if (await findTip()) {
    return 'restored';
  }
  if (isAndroid()) {
    return 'none';
  }
  // Syncs with the App Store, which may ask for the Apple ID password, so only when it is needed
  await NativePurchases.restorePurchases();
  return (await findTip()) ? 'restored' : 'none';
}

/** Looks for a paid tip, open or in the history, and records it. */
async function findTip(): Promise<boolean> {
  if (await settleOpenTips()) {
    return true;
  }
  const found = (await getTips()).some((tip) => isPaid(tip) && !isRefunded(tip));
  if (found) {
    await recordTip();
  }
  return found;
}
