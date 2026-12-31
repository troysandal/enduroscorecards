import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Scanner flag off: scanCard takes a photo and has the user crop it instead of running OCR.
vi.mock('../../src/lib/env', () => ({ config: { enableScanner: false } }));
vi.mock('@capacitor/camera', async (orig) => ({
  ...(await orig<typeof import('@capacitor/camera')>()),
  Camera: {
    checkPermissions: vi.fn(),
    requestPermissions: vi.fn(),
    takePhoto: vi.fn(),
    chooseFromGallery: vi.fn(),
  },
}));
vi.mock('timecard-scanner', () => ({ TimeCardScanner: { cropCard: vi.fn() } }));
vi.mock('../../src/lib/photos', async (orig) => ({
  ...(await orig<typeof import('../../src/lib/photos')>()),
  deleteTempPhoto: vi.fn(),
}));

import { Capacitor } from '@capacitor/core';
import { Camera, CameraErrorCode, MediaTypeSelection } from '@capacitor/camera';
import { TimeCardScanner } from 'timecard-scanner';
import { PHOTO_DIRECTORY, deleteTempPhoto } from '../../src/lib/photos';
import { scanCard } from '../../src/lib/scanCard';

const camera = vi.mocked(Camera);
const cropCard = vi.mocked(TimeCardScanner.cropCard);
const deleteTemp = vi.mocked(deleteTempPhoto);

describe('scanCard (photo only, scanner disabled)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    camera.checkPermissions.mockResolvedValue({ camera: 'granted' } as any);
    camera.takePhoto.mockResolvedValue({ uri: 'file:///tmp/x.jpeg' } as any);
    cropCard.mockResolvedValue({ image: { path: '/data/files/r1/scans/card-1.jpg', webPath: '' } });
  });

  it('crops the photo into the race folder and returns its relative path', async () => {
    expect(await scanCard('r1')).toEqual({ status: 'photo', imagePath: 'r1/scans/card-1.jpg' });
    expect(cropCard).toHaveBeenCalledExactlyOnceWith({
      path: 'file:///tmp/x.jpeg',
      directory: PHOTO_DIRECTORY,
      folder: 'r1/scans',
    });
  });

  it('takes the photo at full quality without the camera library editor, which shrinks it', async () => {
    await scanCard('r1');
    expect(camera.takePhoto).toHaveBeenCalledWith({
      quality: 100,
      editable: 'no',
      correctOrientation: true,
    });
  });

  describe('on a phone with little memory (issue #49)', () => {
    const usualOptions = { quality: 100, editable: 'no', correctOrientation: true };

    function phone(platform: string, reported: { deviceMemory?: unknown }) {
      vi.spyOn(Capacitor, 'getPlatform').mockReturnValue(platform);
      vi.stubGlobal('navigator', reported);
    }

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it.each([0.5, 1, 2])(
      'asks Android for a small thumbnail when it reports %s GB',
      async (memory) => {
        phone('android', { deviceMemory: memory });
        await scanCard('r1');
        expect(camera.takePhoto).toHaveBeenCalledExactlyOnceWith({
          ...usualOptions,
          targetWidth: 512,
          targetHeight: 512,
        });
      },
    );

    it.each([
      ['android', { deviceMemory: 4 }],
      ['android', { deviceMemory: 8 }],
      ['android', { deviceMemory: null }],
      ['android', { deviceMemory: 0 }],
      ['android', { deviceMemory: NaN }],
      ['android', {}],
      ['ios', { deviceMemory: 2 }],
      ['ios', {}],
      ['web', { deviceMemory: 2 }],
    ])('changes nothing on %s reporting %o', async (platform, reported) => {
      phone(platform, reported);
      await scanCard('r1');
      // Strict: an extra option fails even when it is undefined.
      expect(camera.takePhoto.mock.calls).toStrictEqual([[usualOptions]]);
    });

    it('uses the camera plugin version whose size option was checked to leave the photo alone', () => {
      const plugin = resolve(
        import.meta.dirname,
        '../../node_modules/@capacitor/camera/package.json',
      );
      const { version } = JSON.parse(readFileSync(plugin, 'utf8'));
      expect(
        version,
        'The camera plugin changed. On an Android phone with 3 GB of memory or less, check that a new photo ' +
          'still has the full size of the camera, then update the version here and in the comment on SMALL_THUMBNAIL.',
      ).toBe('9.0.1');
    });
  });

  it('keeps the full-size photo until the crop is finished, then deletes it', async () => {
    let finishCrop!: () => void;
    cropCard.mockReturnValue(
      new Promise((resolve) => {
        finishCrop = () =>
          resolve({ image: { path: '/data/files/r1/scans/card-1.jpg', webPath: '' } });
      }),
    );
    const done = scanCard('r1');
    await vi.waitFor(() => expect(cropCard).toHaveBeenCalledOnce());
    expect(deleteTemp).not.toHaveBeenCalled();
    finishCrop();
    await done;
    expect(deleteTemp).toHaveBeenCalledExactlyOnceWith('file:///tmp/x.jpeg');
  });

  it.each([
    ['CANCELLED', { status: 'cancelled' }],
    ['BUSY', { status: 'busy' }],
    ['INVALID_ARGUMENT', { status: 'error', message: 'crop said no' }],
    ['SCAN_FAILED', { status: 'error', message: 'crop said no' }],
  ])(
    'reports a crop that ends in %s and still deletes the full-size photo',
    async (code, outcome) => {
      cropCard.mockRejectedValue({ code, message: 'crop said no' });
      expect(await scanCard('r1')).toEqual(outcome);
      expect(deleteTemp).toHaveBeenCalledExactlyOnceWith('file:///tmp/x.jpeg');
    },
  );

  it.each([
    ['its photo', { image: { path: '/data/files/r1/scans/card-2.jpg' } }, 'r1/scans/card-2.jpg'],
    ['no photo', {}, undefined],
    ['no data', undefined, undefined],
  ])('reports a card without a table, with %s', async (_, data, imagePath) => {
    cropCard.mockRejectedValue({ code: 'NO_TABLE', data });
    expect(await scanCard('r1')).toStrictEqual({ status: 'no-table', imagePath });
  });

  it('reports a failure without a message as text', async () => {
    cropCard.mockRejectedValue('crop broke');
    expect(await scanCard('r1')).toEqual({ status: 'error', message: 'crop broke' });
  });

  it('asks for permission when it is still undecided', async () => {
    camera.checkPermissions.mockResolvedValue({ camera: 'prompt' } as any);
    camera.requestPermissions.mockResolvedValue({ camera: 'granted' } as any);
    expect((await scanCard('r1')).status).toBe('photo');
    expect(camera.requestPermissions).toHaveBeenCalled();
  });

  it.each(['denied', 'prompt'])('is unavailable when permission ends up %s', async (state) => {
    camera.checkPermissions.mockResolvedValue({ camera: state } as any);
    camera.requestPermissions.mockResolvedValue({ camera: state } as any);
    expect((await scanCard('r1')).status).toBe('unavailable');
    expect(camera.takePhoto).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: CameraErrorCode.TakePhotoCancelled }],
    [{ message: 'User cancelled photos app' }],
  ])('treats a user cancel as cancelled (%j)', async (error) => {
    camera.takePhoto.mockRejectedValue(error);
    expect((await scanCard('r1')).status).toBe('cancelled');
    expect(cropCard).not.toHaveBeenCalled();
    expect(deleteTemp).not.toHaveBeenCalled();
  });

  it('reports no camera hardware as unavailable', async () => {
    camera.takePhoto.mockRejectedValue({ code: CameraErrorCode.NoCameraAvailable });
    expect((await scanCard('r1')).status).toBe('unavailable');
  });

  it('reports other camera failures as errors, not cancels', async () => {
    camera.takePhoto.mockRejectedValue({ code: CameraErrorCode.TakePhotoFailed, message: 'boom' });
    expect(await scanCard('r1')).toEqual({ status: 'error', message: 'boom' });
  });

  it('reports a missing photo uri as an error', async () => {
    camera.takePhoto.mockResolvedValue({} as any);
    expect((await scanCard('r1')).status).toBe('error');
  });

  describe('from the photo library', () => {
    beforeEach(() => {
      camera.chooseFromGallery.mockResolvedValue({
        results: [{ uri: '/tmp/pick.png' }],
      } as any);
    });

    it('crops the picked photo into the race folder', async () => {
      expect(await scanCard('r1', 'library')).toEqual({
        status: 'photo',
        imagePath: 'r1/scans/card-1.jpg',
      });
      expect(cropCard).toHaveBeenCalledWith(
        expect.objectContaining({ path: '/tmp/pick.png', folder: 'r1/scans' }),
      );
      expect(deleteTemp).toHaveBeenCalledExactlyOnceWith('/tmp/pick.png');
      expect(camera.takePhoto).not.toHaveBeenCalled();
    });

    it('picks at full quality without the camera library editor', async () => {
      await scanCard('r1', 'library');
      expect(camera.chooseFromGallery).toHaveBeenCalledWith({
        mediaType: MediaTypeSelection.Photo,
        allowMultipleSelection: false,
        quality: 100,
        editable: 'no',
      });
    });

    it('needs no camera permission', async () => {
      camera.checkPermissions.mockResolvedValue({ camera: 'denied' } as any);
      expect((await scanCard('r1', 'library')).status).toBe('photo');
      expect(camera.checkPermissions).not.toHaveBeenCalled();
    });

    it('treats a dismissed picker as cancelled', async () => {
      camera.chooseFromGallery.mockRejectedValue({ code: CameraErrorCode.ChooseMediaCancelled });
      expect((await scanCard('r1', 'library')).status).toBe('cancelled');
      expect(cropCard).not.toHaveBeenCalled();
      expect(deleteTemp).not.toHaveBeenCalled();
    });

    it('treats an empty selection as cancelled', async () => {
      camera.chooseFromGallery.mockResolvedValue({ results: [] } as any);
      expect((await scanCard('r1', 'library')).status).toBe('cancelled');
    });

    it('reports a pick without a uri as an error', async () => {
      camera.chooseFromGallery.mockResolvedValue({ results: [{}] } as any);
      expect((await scanCard('r1', 'library')).status).toBe('error');
    });

    it('reports picker failures as errors, not cancels', async () => {
      camera.chooseFromGallery.mockRejectedValue({
        code: CameraErrorCode.ChooseMediaFailed,
        message: 'boom',
      });
      expect(await scanCard('r1', 'library')).toEqual({ status: 'error', message: 'boom' });
    });
  });
});
