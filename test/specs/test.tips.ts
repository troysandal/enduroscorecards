import { beforeEach, describe, expect, it, vi } from 'vitest';

const SMALL = 'com.troysandal.enduroscorecards.tip.small';
const LARGE = 'com.troysandal.enduroscorecards.tip.large';

const plugin = vi.hoisted(() => ({
  getProducts: vi.fn(),
  getPurchases: vi.fn(),
  getUnfinishedTransactions: vi.fn(),
  purchaseProduct: vi.fn(),
  finishTransaction: vi.fn(),
  consumePurchase: vi.fn(),
  restorePurchases: vi.fn(),
}));
const device = vi.hoisted(() => ({ platform: 'ios' }));
const addListener = vi.hoisted(() => vi.fn());

vi.mock('@capgo/native-purchases', () => ({
  NativePurchases: plugin,
  PURCHASE_TYPE: { INAPP: 'inapp', SUBS: 'subs' },
}));
vi.mock('@capacitor/app', () => ({ App: { addListener } }));
vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => device.platform !== 'web',
    getPlatform: () => device.platform,
  },
}));

type Platform = 'ios' | 'android' | 'web';
type Module = typeof import('../../src/lib/tips.svelte');

let log: string[];
let save: ReturnType<typeof vi.fn<() => Promise<void>>>;

/** Everything the app does is on this list, in order: 'save' and the store calls that change something. */
const logged = (name: string) => async () => {
  log.push(name);
};

const product = (identifier: string, priceString: string) => ({ identifier, priceString });
const both = { products: [product(SMALL, '$1.99'), product(LARGE, '$4.99')] };
/** A paid tip, as the plugin reports it. */
const tip = (over: object = {}) => ({
  transactionId: 't1',
  productIdentifier: SMALL,
  purchaseToken: 't1',
  purchaseState: '1',
  isAcknowledged: false,
  ...over,
});
type StoreTip = ReturnType<typeof tip>;
const refunded = (over: object = {}) =>
  tip({ transactionId: 'r1', revocationDate: '2026-12-01T00:00:00Z', ...over });
const purchases = (...list: object[]) => ({ purchases: list });
const open = (...transactions: object[]) => ({ transactions });
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

/** Tips the store holds open: Android lists them with the purchases, iOS apart. */
const holdsOpen = (platform: Platform, ...list: object[]) =>
  platform === 'android'
    ? plugin.getPurchases.mockResolvedValue(purchases(...list))
    : plugin.getUnfinishedTransactions.mockResolvedValue(open(...list));

/** A fresh copy of the module, after launch has finished its own clean-up and product load. */
async function launch(platform: Platform, { hasTipped = false } = {}): Promise<Module> {
  device.platform = platform;
  vi.resetModules();
  const module = await import('../../src/lib/tips.svelte');
  module.initTips(hasTipped, save);
  await module.cleanUp();
  await module.loadTips();
  return module;
}

const resume = () => (addListener.mock.calls[0]![1] as () => void)();

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  log = [];
  save = vi.fn(logged('save'));
  plugin.getProducts.mockResolvedValue(both);
  plugin.getPurchases.mockResolvedValue(purchases());
  plugin.getUnfinishedTransactions.mockResolvedValue(open());
  plugin.purchaseProduct.mockImplementation(async () => {
    log.push('buy');
    return tip();
  });
  plugin.finishTransaction.mockImplementation(logged('close'));
  plugin.consumePurchase.mockImplementation(logged('consume'));
  plugin.restorePurchases.mockImplementation(logged('sync'));
});

describe('on the web', () => {
  it('never calls the store, and still knows whether someone has tipped', async () => {
    const { tips, loadTips, cleanUp } = await launch('web', { hasTipped: true });
    await loadTips();
    await cleanUp();
    expect(tips.hasTipped).toBe(true);
    expect(tips.products).toEqual([]);
    for (const call of Object.values(plugin)) {
      expect(call).not.toHaveBeenCalled();
    }
    expect(addListener).not.toHaveBeenCalled();
  });
});

describe('loading the tips', () => {
  it('shows small then large, once each, with the store prices', async () => {
    plugin.getProducts.mockResolvedValue({
      products: [product(LARGE, '5,99 €'), product(SMALL, '1,99 €'), product(LARGE, '5,99 €')],
    });
    const { tips } = await launch('ios');
    expect(tips.products).toEqual([
      { id: SMALL, label: 'Small tip', price: '1,99 €' },
      { id: LARGE, label: 'Large tip', price: '5,99 €' },
    ]);
  });

  it('uses the store names', async () => {
    plugin.getProducts.mockResolvedValue({
      products: [
        { ...product(SMALL, '$1.99'), title: 'Braap!' },
        { ...product(LARGE, '$4.99'), title: '' },
      ],
    });
    const { tips } = await launch('ios');
    expect(tips.products.map((p) => p.label)).toEqual(['Braap!', 'Large tip']);
  });

  it('tries again after an error, an empty answer and a single tip, then stops', async () => {
    plugin.getProducts.mockRejectedValueOnce(new Error('offline'));
    const { tips, loadTips } = await launch('ios');
    expect(tips.products).toEqual([]);

    plugin.getProducts.mockResolvedValueOnce({ products: [] });
    await loadTips();
    expect(tips.products).toEqual([]);

    plugin.getProducts.mockResolvedValueOnce({ products: [product(LARGE, '$4.99')] });
    await loadTips();
    expect(tips.products.map((p) => p.id)).toEqual([LARGE]);

    await loadTips();
    expect(tips.products.map((p) => p.id)).toEqual([SMALL, LARGE]);
    await loadTips();
    expect(plugin.getProducts).toHaveBeenCalledTimes(4);
  });

  it('keeps the tip it has when a later answer is empty', async () => {
    plugin.getProducts.mockResolvedValueOnce({ products: [product(SMALL, '$1.99')] });
    const { tips, loadTips } = await launch('ios');
    plugin.getProducts.mockResolvedValueOnce({ products: [] });
    await loadTips();
    expect(tips.products).toHaveLength(1);
  });
});

describe.each(['ios', 'android'] as const)('buying on %s', (platform) => {
  it('saves the tip before closing it', async () => {
    const { tips, buyTip } = await launch(platform);
    expect(await buyTip(SMALL)).toBe('thanks');
    expect(log).toEqual(['buy', 'save', 'close']);
    expect(tips.hasTipped).toBe(true);
    expect(tips.buying).toBeNull();
    expect(plugin.purchaseProduct).toHaveBeenCalledWith({
      productIdentifier: SMALL,
      productType: 'inapp',
      autoAcknowledgePurchases: false,
    });
    expect(plugin.finishTransaction).toHaveBeenCalledWith({ transactionId: 't1' });
  });

  it.each([
    [
      'cancelled',
      platform === 'ios' ? new Error('User cancelled') : { code: 'USER_CANCELED', message: 'x' },
    ],
    [
      'pending',
      platform === 'ios'
        ? new Error('Transaction pending')
        : { code: 'PURCHASE_PENDING', message: 'x' },
    ],
    ['failed', new Error('no network')],
  ])('reports %s, and records nothing', async (result, error) => {
    plugin.purchaseProduct.mockRejectedValue(error);
    const { tips, buyTip } = await launch(platform);
    expect(await buyTip(SMALL)).toBe(result);
    expect(tips.hasTipped).toBe(false);
    expect(tips.buying).toBeNull();
    expect(log).toEqual([]);
  });

  it('leaves the tip open when it cannot be saved, and closes it later', async () => {
    const { tips, buyTip, cleanUp } = await launch(platform);
    save.mockRejectedValueOnce(new Error('disk full'));
    expect(await buyTip(SMALL)).toBe('thanks');
    expect(tips.hasTipped).toBe(true);
    expect(plugin.finishTransaction).not.toHaveBeenCalled();

    holdsOpen(platform, tip());
    await cleanUp();
    expect(log).toEqual(['buy', 'save', 'close']);
  });

  it('still says thanks when closing fails', async () => {
    plugin.finishTransaction.mockRejectedValue(new Error('x'));
    const { buyTip } = await launch(platform);
    expect(await buyTip(SMALL)).toBe('thanks');
  });

  it('ignores a second tap, and Restore, while buying', async () => {
    const purchase = deferred<object>();
    plugin.purchaseProduct.mockReturnValue(purchase.promise);
    const { tips, buyTip, restoreTips } = await launch(platform);
    const first = buyTip(SMALL);
    expect(tips.buying).toBe(SMALL);
    expect(await buyTip(LARGE)).toBeNull();
    expect(await restoreTips()).toBeNull();
    purchase.resolve(tip());
    expect(await first).toBe('thanks');
    expect(plugin.purchaseProduct).toHaveBeenCalledOnce();
  });
});

describe('tipping again on Android', () => {
  const owns = (...list: object[]) => plugin.getPurchases.mockResolvedValue(purchases(...list));

  it('saves, then consumes the earlier tip, then buys', async () => {
    owns(tip({ isAcknowledged: true, purchaseToken: 'old' }));
    const { buyTip } = await launch('android');
    expect(await buyTip(SMALL)).toBe('thanks');
    expect(log).toEqual(['save', 'consume', 'buy', 'save', 'close']);
    expect(plugin.consumePurchase).toHaveBeenCalledWith({ purchaseToken: 'old' });
    expect(plugin.getPurchases).toHaveBeenCalledWith({ productType: 'inapp' });
  });

  it('on a new phone, remembers the earlier tip even if this one is cancelled', async () => {
    owns(tip({ isAcknowledged: true }));
    plugin.purchaseProduct.mockRejectedValue({ code: 'USER_CANCELED' });
    const { tips, buyTip } = await launch('android');
    expect(await buyTip(SMALL)).toBe('cancelled');
    expect(tips.hasTipped).toBe(true);
    expect(log).toEqual(['save', 'consume']);
  });

  it('consumes nothing when the save fails', async () => {
    owns(tip({ isAcknowledged: true }));
    const { buyTip } = await launch('android');
    save.mockRejectedValue(new Error('disk full'));
    expect(await buyTip(SMALL)).toBe('failed');
    expect(save).toHaveBeenCalledOnce();
    expect(log).toEqual([]);
  });

  it('records a paid tip that was never closed, without charging again', async () => {
    const { buyTip } = await launch('android');
    owns(tip());
    expect(await buyTip(SMALL)).toBe('thanks');
    expect(log).toEqual(['save', 'close']);
  });

  it('waits for a pending tip', async () => {
    owns(tip({ purchaseState: '2' }));
    const { tips, buyTip } = await launch('android');
    expect(await buyTip(SMALL)).toBe('pending');
    expect(tips.hasTipped).toBe(false);
    expect(log).toEqual([]);
  });

  it('leaves the other tip alone', async () => {
    owns(tip({ productIdentifier: LARGE, isAcknowledged: true }));
    const { buyTip } = await launch('android');
    expect(await buyTip(SMALL)).toBe('thanks');
    expect(log).toEqual(['buy', 'save', 'close']);
  });

  it('already owned: looks again and settles what it finds, without a second charge', async () => {
    const { buyTip } = await launch('android');
    plugin.getPurchases.mockResolvedValueOnce(purchases()).mockResolvedValueOnce(purchases(tip()));
    plugin.purchaseProduct.mockRejectedValue({ code: 'ITEM_ALREADY_OWNED' });
    expect(await buyTip(SMALL)).toBe('thanks');
    expect(plugin.purchaseProduct).toHaveBeenCalledOnce();
    expect(log).toEqual(['save', 'close']);
  });

  it('already owned: consumes the earlier tip it now finds, then buys', async () => {
    const { buyTip } = await launch('android');
    plugin.getPurchases
      .mockResolvedValueOnce(purchases())
      .mockResolvedValueOnce(purchases(tip({ isAcknowledged: true })));
    plugin.purchaseProduct.mockRejectedValueOnce({ code: 'ITEM_ALREADY_OWNED' });
    expect(await buyTip(SMALL)).toBe('thanks');
    expect(log).toEqual(['save', 'consume', 'buy', 'save', 'close']);
  });

  it('already owned twice: gives up', async () => {
    plugin.purchaseProduct.mockRejectedValue({ code: 'ITEM_ALREADY_OWNED' });
    const { buyTip } = await launch('android');
    expect(await buyTip(SMALL)).toBe('failed');
    expect(plugin.purchaseProduct).toHaveBeenCalledTimes(2);
  });
});

describe('clean-up', () => {
  it('records and closes a tip approved while the app was away', async () => {
    const { tips } = await launch('ios');
    plugin.getUnfinishedTransactions.mockResolvedValue(open(tip()));
    resume();
    await vi.waitFor(() => expect(log).toEqual(['save', 'close']));
    expect(tips.hasTipped).toBe(true);
  });

  it('on Android closes paid tips only, and never asks about subscriptions', async () => {
    holdsOpen(
      'android',
      tip({ purchaseState: '2' }),
      tip({ isAcknowledged: true }),
      tip({ transactionId: 'paid' }),
    );
    await launch('android');
    expect(plugin.finishTransaction.mock.calls).toEqual([[{ transactionId: 'paid' }]]);
    expect(plugin.getUnfinishedTransactions).not.toHaveBeenCalled();
    for (const [options] of plugin.getPurchases.mock.calls) {
      expect(options).toEqual({ productType: 'inapp' });
    }
  });

  it('closes a refunded tip without counting it', async () => {
    plugin.getUnfinishedTransactions.mockResolvedValue(open(refunded()));
    const { tips } = await launch('ios');
    expect(tips.hasTipped).toBe(false);
    expect(log).toEqual(['close']);
  });

  it('ignores other products', async () => {
    plugin.getUnfinishedTransactions.mockResolvedValue(open(tip({ productIdentifier: 'other' })));
    const { tips } = await launch('ios');
    expect(tips.hasTipped).toBe(false);
    expect(log).toEqual([]);
  });

  it('is not queued twice', async () => {
    const { cleanUp } = await launch('ios');
    plugin.getUnfinishedTransactions.mockClear();
    await Promise.all([cleanUp(), cleanUp(), cleanUp()]);
    expect(plugin.getUnfinishedTransactions).toHaveBeenCalledOnce();
  });

  it('skips while a tip is being bought', async () => {
    const purchase = deferred<object>();
    plugin.purchaseProduct.mockReturnValue(purchase.promise);
    const { buyTip, cleanUp } = await launch('ios');
    plugin.getUnfinishedTransactions.mockClear();
    const buying = buyTip(SMALL);
    await cleanUp();
    purchase.resolve(tip());
    await buying;
    expect(plugin.getUnfinishedTransactions).not.toHaveBeenCalled();
  });

  it('makes one store call at a time', async () => {
    const products = deferred<object>();
    plugin.getProducts
      .mockReset()
      .mockResolvedValueOnce({ products: [] })
      .mockReturnValueOnce(products.promise);
    const { loadTips, cleanUp } = await launch('ios');
    plugin.getUnfinishedTransactions.mockClear();
    const loading = loadTips();
    const cleaning = cleanUp();
    await vi.waitFor(() => expect(plugin.getProducts).toHaveBeenCalledTimes(2));
    expect(plugin.getUnfinishedTransactions).not.toHaveBeenCalled();
    products.resolve(both);
    await Promise.all([loading, cleaning]);
    expect(plugin.getUnfinishedTransactions).toHaveBeenCalledOnce();
  });
});

describe.each(['ios', 'android'] as const)('tapping a tip during a clean-up on %s', (platform) => {
  const small = () => tip({ transactionId: 'small', purchaseToken: 'small' });
  const large = () =>
    tip({ transactionId: 'large', purchaseToken: 'large', productIdentifier: LARGE });

  /** A store that remembers: closing a tip acknowledges it on Android, and takes it off the open list on iOS. */
  function storeHolds(...list: StoreTip[]) {
    plugin.getPurchases.mockImplementation(async () => purchases(...list.map((t) => ({ ...t }))));
    plugin.getUnfinishedTransactions.mockImplementation(async () =>
      open(...list.filter((t) => !t.isAcknowledged)),
    );
    plugin.finishTransaction.mockImplementation(
      async ({ transactionId }: { transactionId: string }) => {
        log.push('close');
        const closed = list.find((t) => t.transactionId === transactionId);
        if (closed) {
          closed.isAcknowledged = true;
        }
      },
    );
  }

  /** Starts a clean-up that waits in its nth save. */
  async function cleanUpWaitingInSave(module: Module, nth = 1) {
    const saving = deferred<void>();
    let saves = 0;
    save.mockImplementation(async () => {
      log.push('save');
      if (++saves === nth) {
        await saving.promise;
      }
    });
    const cleaning = module.cleanUp();
    await vi.waitFor(() => expect(saves).toBe(nth));
    return { cleaning, finishSaving: () => saving.resolve() };
  }

  it.each([false, true])(
    'says thanks for the tip being recorded, without selling it again (tipped before: %s)',
    async (hasTipped) => {
      const module = await launch(platform, { hasTipped });
      storeHolds(small());
      const { finishSaving } = await cleanUpWaitingInSave(module);
      const buying = module.buyTip(SMALL);
      finishSaving();
      expect(await buying).toBe('thanks');
      expect(log).toEqual(['save', 'close']);
    },
  );

  it('says thanks for a tip already recorded while the next one still is', async () => {
    const module = await launch(platform);
    storeHolds(small(), large());
    const { finishSaving } = await cleanUpWaitingInSave(module, 2);
    const buying = module.buyTip(SMALL);
    finishSaving();
    expect(await buying).toBe('thanks');
    expect(log).toEqual(['save', 'close', 'save', 'close']);
  });

  it('sells the other tip', async () => {
    const module = await launch(platform);
    storeHolds(small());
    const { finishSaving } = await cleanUpWaitingInSave(module);
    const buying = module.buyTip(LARGE);
    finishSaving();
    expect(await buying).toBe('thanks');
    expect(log).toEqual(['save', 'close', 'buy', 'save', 'close']);
    expect(plugin.purchaseProduct).toHaveBeenCalledWith(
      expect.objectContaining({ productIdentifier: LARGE }),
    );
  });

  it('sells the same tip again once the clean-up is over', async () => {
    const module = await launch(platform);
    storeHolds(small());
    await module.cleanUp();
    log = [];
    expect(await module.buyTip(SMALL)).toBe('thanks');
    expect(log).toEqual([
      ...(platform === 'android' ? ['save', 'consume'] : []),
      'buy',
      'save',
      'close',
    ]);
  });

  it('says thanks when the tip was saved but could not be closed', async () => {
    const module = await launch(platform);
    storeHolds(small());
    plugin.finishTransaction.mockRejectedValue(new Error('offline'));
    const { finishSaving } = await cleanUpWaitingInSave(module);
    const buying = module.buyTip(SMALL);
    finishSaving();
    expect(await buying).toBe('thanks');
    expect(log).toEqual(['save']);
    expect(plugin.purchaseProduct).not.toHaveBeenCalled();
  });

  it('says thanks when the tip could not be saved, and records it later', async () => {
    const module = await launch(platform);
    storeHolds(small());
    const saving = deferred<void>();
    save.mockImplementationOnce(async () => {
      await saving.promise;
      throw new Error('disk full');
    });
    void module.cleanUp();
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
    const buying = module.buyTip(SMALL);
    saving.resolve();
    expect(await buying).toBe('thanks');
    expect(log).toEqual([]);
    await module.cleanUp();
    expect(log).toEqual(['save', 'close']);
    expect(plugin.purchaseProduct).not.toHaveBeenCalled();
  });

  it('does not count a refunded tip', async () => {
    const module = await launch(platform);
    const closing = deferred<void>();
    plugin.getPurchases.mockResolvedValueOnce(purchases(refunded()));
    plugin.getUnfinishedTransactions.mockResolvedValueOnce(open(refunded()));
    plugin.finishTransaction.mockImplementationOnce(() => closing.promise);
    void module.cleanUp();
    await vi.waitFor(() => expect(plugin.finishTransaction).toHaveBeenCalledOnce());
    // Google no longer lists a refunded tip as owned
    plugin.getPurchases.mockResolvedValue(purchases());
    const buying = module.buyTip(SMALL);
    closing.resolve();
    expect(await buying).toBe('thanks');
    expect(plugin.purchaseProduct).toHaveBeenCalledOnce();
  });
});

describe('restoring', () => {
  it.each(['ios', 'android'] as const)(
    'finds an earlier tip on %s without a sync',
    async (platform) => {
      plugin.getPurchases.mockResolvedValue(purchases(tip({ isAcknowledged: true })));
      const { tips, restoreTips } = await launch(platform);
      expect(await restoreTips()).toBe('restored');
      expect(tips.hasTipped).toBe(true);
      expect(tips.restoring).toBe(false);
      expect(log).toEqual(['save']);
    },
  );

  it('iOS syncs with the App Store only when the first look finds nothing', async () => {
    plugin.getPurchases.mockResolvedValueOnce(purchases()).mockResolvedValueOnce(purchases(tip()));
    const { restoreTips } = await launch('ios');
    expect(await restoreTips()).toBe('restored');
    expect(log).toEqual(['sync', 'save']);
  });

  it.each([
    ['ios', ['sync']],
    ['android', []],
  ] as const)('finds nothing on %s', async (platform, calls) => {
    const { tips, restoreTips } = await launch(platform);
    expect(await restoreTips()).toBe('none');
    expect(tips.hasTipped).toBe(false);
    expect(log).toEqual(calls);
  });

  it('does not count refunded, pending or other purchases', async () => {
    const { restoreTips } = await launch('android');
    plugin.getPurchases.mockResolvedValue(
      purchases(tip({ purchaseState: '2' }), tip({ productIdentifier: 'other' })),
    );
    expect(await restoreTips()).toBe('none');

    const ios = await launch('ios');
    plugin.getPurchases.mockResolvedValue(purchases(refunded()));
    expect(await ios.restoreTips()).toBe('none');
    expect(log).toEqual(['sync']);
  });

  it('finds the paid tip next to a refunded one', async () => {
    plugin.getPurchases.mockResolvedValue(purchases(refunded(), tip()));
    const { restoreTips } = await launch('ios');
    expect(await restoreTips()).toBe('restored');
  });

  it.each(['ios', 'android'] as const)(
    'records and closes an open tip first on %s',
    async (platform) => {
      const { restoreTips } = await launch(platform);
      holdsOpen(platform, tip());
      expect(await restoreTips()).toBe('restored');
      expect(log).toEqual(['save', 'close']);
    },
  );

  it('iOS closes an open tip that only the sync brings in', async () => {
    const { restoreTips } = await launch('ios');
    plugin.restorePurchases.mockImplementation(async () => {
      log.push('sync');
      holdsOpen('ios', tip());
    });
    expect(await restoreTips()).toBe('restored');
    expect(log).toEqual(['sync', 'save', 'close']);
  });

  it('still restores until the app closes when the save fails', async () => {
    plugin.getPurchases.mockResolvedValue(purchases(tip()));
    const { tips, restoreTips } = await launch('ios');
    save.mockRejectedValue(new Error('disk full'));
    expect(await restoreTips()).toBe('restored');
    expect(tips.hasTipped).toBe(true);
  });

  it.each(['ios', 'android'] as const)(
    'reports a failure on %s, and can be used again',
    async (platform) => {
      const { restoreTips } = await launch(platform);
      (platform === 'ios' ? plugin.restorePurchases : plugin.getPurchases).mockRejectedValueOnce(
        new Error('x'),
      );
      expect(await restoreTips()).toBe('failed');
      expect(await restoreTips()).toBe('none');
    },
  );

  it('ignores a second tap, and buying, meanwhile', async () => {
    const history = deferred<object>();
    plugin.getPurchases.mockReturnValue(history.promise);
    const { tips, restoreTips, buyTip } = await launch('ios');
    const first = restoreTips();
    expect(tips.restoring).toBe(true);
    expect(await restoreTips()).toBeNull();
    expect(await buyTip(SMALL)).toBeNull();
    history.resolve(purchases(tip()));
    expect(await first).toBe('restored');
    expect(plugin.purchaseProduct).not.toHaveBeenCalled();
  });
});
