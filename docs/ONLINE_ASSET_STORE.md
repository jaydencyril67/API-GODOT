# Digital World Online Asset Store

The first asset-store release uses the existing Supabase project:

- Supabase Storage bucket: `digital-world-assets`
- Catalogue table: `public.digital_world_assets`
- Public catalogue API: `GET /api/assets`
- Single asset API: `GET /api/assets/:assetId`

The bucket is intended for game-ready assets that players are allowed to retrieve. It must be created as a **public bucket** so Godot can load published assets through the Storage CDN without embedding privileged credentials in the game client. Do not upload confidential, licensed-for-private-use, or unreleased files to this bucket.

## Create the bucket

In the Supabase Dashboard:

1. Open the existing `digitalworld` project.
2. Open Storage and create a bucket named `digital-world-assets`.
3. Enable public read access.
4. Set the maximum file size to 50 MB (the current Free-plan global limit).
5. Restrict allowed MIME types to `model/gltf-binary` if the dashboard offers this option.
6. Keep upload and delete permissions restricted to project administrators.

The bucket is not created by the SQL migration; create it once in the Storage dashboard.

## Upload an asset

Use versioned, lowercase paths. Example:

`security_buildings/dw-security-001/v1/model.glb`

Avoid replacing an existing object in place. Upload a new version to a new path, such as `v2/model.glb`, so caches cannot serve an old model after an update.

## Register an uploaded asset

After uploading and validating the GLB, insert its catalogue record in the Supabase SQL Editor:

```sql
insert into public.digital_world_assets (
  asset_id,
  name,
  category,
  description,
  version,
  storage_path,
  file_size_bytes,
  metadata,
  is_published,
  is_active
) values (
  'DW-SECURITY-001',
  'Security Building 01',
  'security_building',
  'First Digital World security building asset.',
  1,
  'security_buildings/dw-security-001/v1/model.glb',
  12345678,
  '{"format":"glb","has_rigging":false,"lod_count":1}'::jsonb,
  true,
  true
);
```

Replace the example file size with the actual uploaded file size in bytes. Keep `is_published=false` until the asset has been checked in Godot.

## API responses

- `GET https://api-godot.onrender.com/api/assets`
- `GET https://api-godot.onrender.com/api/assets?category=security_building`
- `GET https://api-godot.onrender.com/api/assets/DW-SECURITY-001`

Only records with both `is_published=true` and `is_active=true` are returned.

## Storage and data limits

The existing Supabase Free plan currently provides 1 GB file storage, 5 GB egress, 5 GB cached egress, and a 50 MB maximum upload size per file. These are prototype limits, not production capacity guarantees. Monitor Storage and egress usage before inviting players to use the catalogue.

Large uploads should use Supabase TUS resumable uploads. This is especially useful on unstable mobile connections.

## Security

- Never place Supabase service-role or secret keys in Godot.
- Only administrators should upload, replace, or delete bucket objects.
- The public bucket is readable by anyone who knows an object URL. Publish only assets intended for all game clients.
- The catalogue table grants public read access only to published and active records; client roles cannot insert, update, or delete catalogue records.
