import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

type AssetRow = {
  asset_id: string;
  name: string;
  category: string;
  description: string | null;
  version: number;
  storage_path: string;
  file_size_bytes: number;
  sha256: string | null;
  metadata: Record<string, unknown>;
};

const ASSET_FIELDS =
  'asset_id,name,category,description,version,storage_path,file_size_bytes,sha256,metadata';

@Injectable()
export class AssetsService {
  private get supabaseUrl(): string {
    const value = process.env.SUPABASE_URL?.trim();
    if (!value) throw new ServiceUnavailableException('SUPABASE_URL is not configured.');
    return value.replace(/\/+$/, '');
  }

  private get publishableKey(): string {
    const value = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
    if (!value) {
      throw new ServiceUnavailableException('SUPABASE_PUBLISHABLE_KEY is not configured.');
    }
    return value;
  }

  private get bucketName(): string {
    return process.env.ASSET_STORAGE_BUCKET?.trim() || 'digital-world-assets';
  }

  private async queryCatalog(filters: string): Promise<AssetRow[]> {
    let response: Response;
    try {
      response = await fetch(
        `${this.supabaseUrl}/rest/v1/digital_world_assets?select=${ASSET_FIELDS}&is_published=eq.true&is_active=eq.true&${filters}`,
        {
          method: 'GET',
          headers: {
            apikey: this.publishableKey,
            Accept: 'application/json',
          },
        },
      );
    } catch {
      throw new ServiceUnavailableException('The Digital World asset catalogue could not be reached.');
    }

    const raw = await response.text();
    let payload: unknown;
    try {
      payload = raw ? JSON.parse(raw) as unknown : [];
    } catch {
      throw new ServiceUnavailableException('The asset catalogue returned an invalid response.');
    }

    if (!response.ok) {
      throw new ServiceUnavailableException('The Digital World asset catalogue request failed.');
    }
    if (!Array.isArray(payload)) {
      throw new ServiceUnavailableException('The asset catalogue returned an unexpected response.');
    }
    return payload as AssetRow[];
  }

  private present(row: AssetRow): Record<string, unknown> {
    const encodedPath = row.storage_path
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    const downloadUrl =
      `${this.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(this.bucketName)}/${encodedPath}`;

    return {
      asset_id: row.asset_id,
      name: row.name,
      category: row.category,
      description: row.description,
      version: row.version,
      file_size_bytes: Number(row.file_size_bytes),
      sha256: row.sha256,
      metadata: row.metadata ?? {},
      download_url: downloadUrl,
    };
  }

  async list(category?: string): Promise<{ assets: Record<string, unknown>[]; count: number }> {
    let filters = 'order=category.asc,name.asc&limit=200';
    if (category !== undefined && category.trim() !== '') {
      const normalized = category.trim().toLowerCase();
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(normalized)) {
        throw new BadRequestException('The asset category is invalid.');
      }
      filters += `&category=eq.${encodeURIComponent(normalized)}`;
    }

    const rows = await this.queryCatalog(filters);
    const assets = rows.map((row) => this.present(row));
    return { assets, count: assets.length };
  }

  async getOne(assetId: string): Promise<Record<string, unknown>> {
    const normalized = assetId.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{2,79}$/.test(normalized)) {
      throw new BadRequestException('The asset ID is invalid.');
    }

    const rows = await this.queryCatalog(
      `asset_id=eq.${encodeURIComponent(normalized)}&limit=1`,
    );
    if (rows.length === 0) {
      throw new NotFoundException('This asset is not published in the Digital World catalogue.');
    }
    return this.present(rows[0]);
  }
}
