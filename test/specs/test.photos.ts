import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@capacitor/filesystem', async (orig) => ({
  ...(await orig<typeof import('@capacitor/filesystem')>()),
  Filesystem: { getUri: vi.fn(), deleteFile: vi.fn() },
}));

import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { deleteTempPhoto } from '../../src/lib/photos';

const fs = vi.mocked(Filesystem);
const ANDROID_CACHE = '/data/user/0/com.example/cache';
const IOS_TEMP = '/var/mobile/Containers/Data/Application/A-1/tmp';

function onPlatform(platform: 'android' | 'ios' | 'web', folder: string) {
  vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(platform !== 'web');
  vi.spyOn(Capacitor, 'getPlatform').mockReturnValue(platform);
  fs.getUri.mockImplementation(async ({ path }) => ({
    uri: `file://${folder}/${encodeURIComponent(path)}`,
  }));
}

describe('deleteTempPhoto', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
    fs.deleteFile.mockResolvedValue(undefined);
  });

  describe('on Android', () => {
    beforeEach(() => onPlatform('android', ANDROID_CACHE));

    it.each([
      ['a plain path', `${ANDROID_CACHE}/IMG_1.jpg`, 'IMG_1.jpg'],
      ['a file URI', `file://${ANDROID_CACHE}/IMG_1.jpg`, 'IMG_1.jpg'],
      ['a percent-encoded URI', `file://${ANDROID_CACHE}/my%20card.jpg`, 'my card.jpg'],
      ['a plain path with a percent sign', `${ANDROID_CACHE}/100%.jpg`, '100%.jpg'],
    ])('deletes the camera library copy given as %s', async (_, photo, path) => {
      await deleteTempPhoto(photo);
      expect(fs.deleteFile).toHaveBeenCalledExactlyOnceWith({ path, directory: Directory.Cache });
    });

    it.each([
      ['the original in the photo library', '/storage/emulated/0/DCIM/Camera/IMG_1.jpg'],
      ['a folder whose name starts the same', '/data/user/0/com.example/cache2/IMG_1.jpg'],
      ['a path that climbs out of the folder', `${ANDROID_CACHE}/../files/IMG_1.jpg`],
      ['a file in a subfolder', `${ANDROID_CACHE}/other/IMG_1.jpg`],
      ['a content URI', 'content://media/picker/0/1'],
      ['the folder itself', `${ANDROID_CACHE}/`],
      ['the current folder', `${ANDROID_CACHE}/.`],
      ['a parent folder', `${ANDROID_CACHE}/..`],
      ['an empty path', ''],
    ])('leaves %s alone', async (_, photo) => {
      await deleteTempPhoto(photo);
      expect(fs.deleteFile).not.toHaveBeenCalled();
    });
  });

  it.each([
    ['/var', '/private/var'],
    ['/private/var', '/var'],
  ])('on iOS matches a photo under %s with a folder under %s', async (photoRoot, folderRoot) => {
    onPlatform('ios', IOS_TEMP.replace('/var', folderRoot));
    await deleteTempPhoto(`file://${IOS_TEMP.replace('/var', photoRoot)}/picture_1.jpeg`);
    expect(fs.deleteFile).toHaveBeenCalledExactlyOnceWith({
      path: 'picture_1.jpeg',
      directory: Directory.Temporary,
    });
  });

  it('on iOS leaves the original in the photo library alone', async () => {
    onPlatform('ios', IOS_TEMP);
    await deleteTempPhoto('file:///var/mobile/Media/DCIM/100APPLE/IMG_0001.HEIC');
    expect(fs.deleteFile).not.toHaveBeenCalled();
  });

  it('does nothing on the web', async () => {
    onPlatform('web', ANDROID_CACHE);
    await deleteTempPhoto(`${ANDROID_CACHE}/IMG_1.jpg`);
    expect(fs.getUri).not.toHaveBeenCalled();
    expect(fs.deleteFile).not.toHaveBeenCalled();
  });

  it('never throws', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    onPlatform('android', ANDROID_CACHE);
    fs.deleteFile.mockRejectedValue(new Error('gone'));
    await expect(deleteTempPhoto(`${ANDROID_CACHE}/IMG_1.jpg`)).resolves.toBeUndefined();
    await expect(deleteTempPhoto('file:///bad%')).resolves.toBeUndefined();
  });
});
