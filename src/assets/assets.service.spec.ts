import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetsService } from './assets.service.js';

describe('AssetsService', () => {
  let service: AssetsService;
  let fetchMock: ReturnType<typeof vi.fn>;

  const asset = {
    asset_id: 'DW-SECURITY-001',
    name: 'Security Building 01',
    category: 'security_building',
    description: 'First security building asset.',
    version: 1,
    storage_path: 'security_buildings/dw-security-001/v1/model.glb',
    file_size_bytes: 12_345_678,
    sha256: 'a'.repeat(64),
    metadata: { format: 'glb', has_rigging: false },
  };

  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_PUBLISHABLE_KEY = 'test-publishable-key';
    process.env.ASSET_STORAGE_BUCKET = 'digital-world-assets';
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    service = new AssetsService();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists only published catalogue records and returns their public storage URLs', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify([asset]), { status: 200 }),
    );

    const result = await service.list();

    expect(result.count).toBe(1);
    expect(result.assets[0]).toMatchObject({
      asset_id: asset.asset_id,
      name: asset.name,
      file_size_bytes: asset.file_size_bytes,
      download_url:
        'https://example.supabase.co/storage/v1/object/public/digital-world-assets/security_buildings/dw-security-001/v1/model.glb',
    });
    expect(String(fetchMock.mock.calls[0][0])).toContain('is_published=eq.true');
    expect(String(fetchMock.mock.calls[0][0])).toContain('is_active=eq.true');
  });

  it('filters the catalogue by a validated category', async () => {
    fetchMock.mockResolvedValue(new Response('[]', { status: 200 }));

    await service.list('security_building');

    expect(String(fetchMock.mock.calls[0][0])).toContain(
      'category=eq.security_building',
    );
    await expect(service.list('security building')).rejects.toThrow(
      'The asset category is invalid.',
    );
  });

  it('returns a not-found response for an unpublished or missing asset', async () => {
    fetchMock.mockResolvedValue(new Response('[]', { status: 200 }));

    await expect(service.getOne('DW-SECURITY-999')).rejects.toThrow(
      'This asset is not published in the Digital World catalogue.',
    );
  });

  it('rejects malformed asset IDs before making a network request', async () => {
    await expect(service.getOne('../private')).rejects.toThrow(
      'The asset ID is invalid.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
