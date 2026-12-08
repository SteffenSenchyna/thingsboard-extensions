#!/usr/bin/env python3
"""
Upload the ThingsBoard JS extension bundle (its entry and its chunks) using 1Password for credentials
"""

import asyncio
import os
import requests
import base64
import re
from onepassword.client import Client


async def get_1password_secrets():
  """Retrieve credentials from 1Password using async client"""
  token = os.getenv("OP_SERVICE_ACCOUNT_TOKEN")

  if not token:
    raise ValueError("OP_SERVICE_ACCOUNT_TOKEN environment variable not set")

  # Remove any whitespace or newlines
  token = token.strip()

  try:
    # Connect to 1Password
    client = await Client.authenticate(
      auth=token,
      integration_name="production",
      integration_version="v1.0.0"
    )

    # Retrieve secrets
    username = await client.secrets.resolve("op://prd/prd-service-account/username")
    password = await client.secrets.resolve("op://prd/prd-service-account/credential")
    url = await client.secrets.resolve("op://prd/prd-service-account/url")

    return username, password, url
  except Exception as e:
    print(f"1Password authentication failed: {e}")
    raise


def login_to_thingsboard(base_url, username, password):
  """Login to ThingsBoard and get JWT token"""
  login_url = f"{base_url}/api/auth/login"

  payload = {
    "username": username,
    "password": password
  }

  response = requests.post(login_url, json=payload)
  response.raise_for_status()

  data = response.json()
  return data['token']


def get_all_extension_modules(base_url, token):
  """Get all JS_MODULE EXTENSION resources from ThingsBoard"""
  all_resources = []
  page = 0
  page_size = 100

  headers = {
    "X-Authorization": f"Bearer {token}"
  }

  while True:
    list_url = f"{base_url}/api/resource?pageSize={page_size}&page={page}&resourceType=JS_MODULE&resourceSubType=EXTENSION"

    try:
      response = requests.get(list_url, headers=headers)
      response.raise_for_status()
      result = response.json()

      data = result.get('data', [])
      all_resources.extend(data)

      # Check if there are more pages
      if not result.get('hasNext', False):
        break

      page += 1
    except Exception as e:
      print(f"Error fetching extension modules: {e}")
      break

  return all_resources


ENTRY = "thingsboard-extension-widgets.js"
CHUNK_PREFIX = "thingsboard-extension-widgets-"
TARGET_DIR = "target/generated-resources"
# A chunk's name as the entry and the chunks import it ("./thingsboard-extension-widgets-core-x.js").
CHUNK_REF = re.compile(r"\./(thingsboard-extension-widgets-[A-Za-z0-9_.-]+?\.js)\b")


def live_chunks(base_url, token):
  """The chunks the live bundle uses: the entry's imports, theirs, and so on (none for a bundle without chunks)."""
  headers = {"X-Authorization": f"Bearer {token}"}
  seen = set()
  todo = [ENTRY]
  while todo:
    key = todo.pop()
    response = requests.get(f"{base_url}/api/resource/js_module/tenant/{key}", headers=headers)
    if response.status_code != 200:
      print(f"  (couldn't read the live {key}: {response.status_code})")
      continue
    for chunk in CHUNK_REF.findall(response.text):
      if chunk not in seen:
        seen.add(chunk)
        todo.append(chunk)
  return seen


def upload_js_resource(base_url, token, file_path, existing):
  """Create or update one JS_MODULE EXTENSION resource, keyed by its file name."""
  headers = {
    "X-Authorization": f"Bearer {token}",
    "Content-Type": "application/json"
  }
  with open(file_path, 'rb') as f:
    js_content = f.read()
  filename = os.path.basename(file_path)
  payload = {
    "title": filename[:-len('.js')] if filename.endswith('.js') else filename,
    "resourceType": "JS_MODULE",
    "resourceSubType": "EXTENSION",
    "resourceKey": filename,
    "data": base64.b64encode(js_content).decode('utf-8'),
    "fileName": filename
  }
  resource = existing.get(filename)
  if resource:
    payload["id"] = {"id": resource['id']['id'], "entityType": "TB_RESOURCE"}
    if resource.get('tenantId'):
      payload["tenantId"] = resource.get('tenantId')
  response = requests.post(f"{base_url}/api/resource", headers=headers, json=payload)
  if response.status_code != 200:
    print(f"Response Body: {response.text}")
  response.raise_for_status()
  result = response.json()
  print(f"  {'Updated' if resource else 'Created'} {filename} ({len(js_content) / 1024:.0f} KB, ETag {result.get('etag', '')[:12]}…)")
  return result


def delete_resource(base_url, token, resource):
  response = requests.delete(f"{base_url}/api/resource/{resource['id']['id']}", headers={"X-Authorization": f"Bearer {token}"})
  if response.status_code != 200:
    print(f"  Couldn't delete {resource.get('resourceKey')}: {response.status_code} {response.text}")
  else:
    print(f"  Deleted {resource.get('resourceKey')}")


async def main():
  # The bundle: its entry (what the widget types and Home's page load) and its chunks (the core it imports, each app's), each a
  # resource of its own keyed by its file name. The chunks go first and the entry last, so a page never loads an entry whose
  # chunks aren't there yet; the chunks of the build this replaces stay (a page open on it still loads its apps' chunks), older
  # ones are deleted.
  # A chunk's gzipped copy (<chunk>.js.gz) goes up beside it: the entry's loader reads it where the browser can unzip it.
  files = sorted(f for f in os.listdir(TARGET_DIR) if (f.endswith(".js") or f.endswith(".js.gz")) and (f == ENTRY or f.startswith(CHUNK_PREFIX)))
  if ENTRY not in files:
    raise FileNotFoundError(f"{TARGET_DIR}/{ENTRY} not found: run yarn build first")
  chunks = [f for f in files if f != ENTRY]

  try:
    print("=" * 70)
    print("ThingsBoard Extension Module Upload")
    print("=" * 70)
    print("\nRetrieving credentials from 1Password...")
    username, password, base_url = await get_1password_secrets()

    print(f"Logging in to ThingsBoard at {base_url}...")
    token = login_to_thingsboard(base_url, username, password)
    print("✓ Login successful!\n")

    existing = {r.get('resourceKey'): r for r in get_all_extension_modules(base_url, token)}
    previous = live_chunks(base_url, token)
    print(f"Live bundle's chunks: {len(previous)}")

    print(f"\nUploading {len(chunks)} chunk(s), then the entry:")
    for chunk in chunks:
      upload_js_resource(base_url, token, os.path.join(TARGET_DIR, chunk), existing)
    result = upload_js_resource(base_url, token, os.path.join(TARGET_DIR, ENTRY), existing)

    keep = set(files) | previous | {f"{chunk}.gz" for chunk in previous}
    stale = [r for key, r in existing.items() if key and key.startswith(CHUNK_PREFIX) and (key.endswith(".js") or key.endswith(".js.gz")) and key not in keep]
    if stale:
      print(f"\nDeleting {len(stale)} chunk(s) of older builds:")
      for resource in stale:
        delete_resource(base_url, token, resource)

    print("\n" + "=" * 70)
    print("✓ UPLOAD SUCCESSFUL!")
    print("=" * 70)
    print(f"  Resource ID: {result.get('id', {}).get('id', 'N/A')}")
    print(f"  Resource Key: {result.get('resourceKey', 'N/A')}")
    print(f"  ETag: {result.get('etag', 'N/A')[:16]}...")
    print("=" * 70)

  except Exception as e:
    print("\n" + "=" * 70)
    print("✗ ERROR")
    print("=" * 70)
    print(f"{e}")
    print("=" * 70)
    raise


if __name__ == "__main__":
  asyncio.run(main())
