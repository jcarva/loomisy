import { createDocumentFilePort } from './expoFilePort';

type Instance = {
  uri: string;
  exists: boolean;
  write: jest.Mock;
  move: jest.Mock;
  delete: jest.Mock;
  bytes: jest.Mock;
  list: jest.Mock;
  create: jest.Mock;
  name: string;
};

const mockFiles = new Map<string, Instance>();
const mockInstance = (uri: string, exists: boolean): Instance => ({
  uri,
  exists,
  name: uri.split('/').pop() ?? '',
  write: jest.fn().mockResolvedValue(undefined),
  move: jest.fn().mockResolvedValue(undefined),
  delete: jest.fn(),
  bytes: jest.fn().mockResolvedValue(new Uint8Array([1])),
  list: jest.fn().mockReturnValue([]),
  create: jest.fn(),
});

jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) =>
    parts.map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri)).join('/');
  const make = (...parts: unknown[]) => {
    const uri = join(parts);
    if (!mockFiles.has(uri)) mockFiles.set(uri, mockInstance(uri, false));
    return mockFiles.get(uri);
  };
  return {
    File: jest.fn(make),
    Directory: jest.fn(make),
    Paths: { document: { uri: 'doc' }, cache: { uri: 'cache' } },
  };
});

beforeEach(() => mockFiles.clear());

describe('expoFilePort (mocked native module)', () => {
  it('move never passes overwrite: true (not atomic on Android)', async () => {
    const port = createDocumentFilePort();
    await port.move('a/f.tmp', 'a/f');
    const source = mockFiles.get('doc/a/f.tmp');
    expect(source?.move).toHaveBeenCalledTimes(1);
    const options = source?.move.mock.calls[0][1];
    expect(options?.overwrite).not.toBe(true);
  });

  it('remove of a missing file resolves and deletes nothing', async () => {
    const port = createDocumentFilePort();
    await expect(port.remove('missing')).resolves.toBeUndefined();
    expect(mockFiles.get('doc/missing')?.delete).not.toHaveBeenCalled();
  });

  it('remove deletes an existing file', async () => {
    mockFiles.set('doc/here', mockInstance('doc/here', true));
    await createDocumentFilePort().remove('here');
    expect(mockFiles.get('doc/here')?.delete).toHaveBeenCalledTimes(1);
  });

  it('write passes the bytes and maps a full disk to STORAGE_FULL', async () => {
    const port = createDocumentFilePort();
    const bytes = new Uint8Array([1, 2]);
    await port.write('f.tmp', bytes);
    expect(mockFiles.get('doc/f.tmp')?.write).toHaveBeenCalledWith(bytes);
    mockFiles
      .get('doc/f.tmp')
      ?.write.mockRejectedValue(new Error('ENOSPC (No space left on device)'));
    await expect(port.write('f.tmp', bytes)).rejects.toMatchObject({ code: 'STORAGE_FULL' });
  });

  it('list of a missing folder is empty and ensureDir is idempotent with intermediates', async () => {
    const port = createDocumentFilePort();
    expect(await port.list('nowhere')).toEqual([]);
    await port.ensureDir('a/b');
    expect(mockFiles.get('doc/a/b')?.create).toHaveBeenCalledWith({
      intermediates: true,
      idempotent: true,
    });
  });
});
