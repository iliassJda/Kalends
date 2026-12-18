// One-time sign-in that lets the GitHub workflows read Search Console with
// your own Google account (read-only). Run it on your computer:
//
//   node scripts/search-console-login.mjs path/to/client_secret_….json
//
// The .json file is the OAuth client you create in Google Cloud (type
// "Desktop app"). The script opens Google's consent page in your browser,
// then puts the value for the GSC_OAUTH GitHub secret on your clipboard.
// It never prints the secret, so it's safe to screenshot the terminal.

import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { SCOPE, TOKEN_URL } from './search-console.mjs';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const SITES_URL = 'https://searchconsole.googleapis.com/webmasters/v3/sites';

const file = process.argv[2];
if (!file) {
  console.error(
    'Usage: node scripts/search-console-login.mjs path/to/client_secret.json',
  );
  process.exit(2);
}
const json = JSON.parse(readFileSync(file, 'utf8'));
const { client_id, client_secret } = json.installed ?? json.web ?? json;
if (!client_id || !client_secret) {
  console.error(
    `${file} has no client_id and client_secret. Download the OAuth client's JSON from Google Cloud → Identifiants.`,
  );
  process.exit(2);
}

const state = randomBytes(16).toString('hex');
const verifier = randomBytes(32).toString('base64url');
const challenge = createHash('sha256').update(verifier).digest('base64url');

function openBrowser(url) {
  const [command, args] =
    process.platform === 'win32'
      ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];
  spawn(command, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}

/** Puts text on the clipboard; false if there's no clipboard tool. */
function copy(text) {
  const [command, args] =
    process.platform === 'win32'
      ? ['clip', []]
      : process.platform === 'darwin'
        ? ['pbcopy', []]
        : ['xclip', ['-selection', 'clipboard']];
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: ['pipe', 'ignore', 'ignore'] });
    child.on('error', () => resolve(false));
    child.on('close', (code) => resolve(code === 0));
    child.stdin.end(text);
  });
}

async function finish(code, redirectUri) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id,
      client_secret,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) {
    throw new Error(
      `Google refused the sign-in: ${response.status} ${await response.text()}`,
    );
  }
  const tokens = await response.json();
  if (!tokens.refresh_token) {
    throw new Error(
      'Google sent no refresh token. Remove the app at myaccount.google.com/permissions and run this again.',
    );
  }

  const sites = await fetch(SITES_URL, {
    headers: { authorization: `Bearer ${tokens.access_token}` },
  }).then((r) => (r.ok ? r.json() : { siteEntry: [] }));
  const properties = (sites.siteEntry ?? []).map((site) => site.siteUrl);

  const secret = JSON.stringify({
    client_id,
    client_secret,
    refresh_token: tokens.refresh_token,
  });
  const copied = await copy(secret);

  console.log('\nSigned in.');
  if (properties.length) {
    console.log(
      `Search Console properties you can read: ${properties.join(', ')}`,
    );
    if (!properties.includes('sc-domain:kalends.me')) {
      console.log(
        'There is no sc-domain:kalends.me among them: add a GitHub repository variable GSC_SITE with the kalends.me one above.',
      );
    }
  } else {
    console.log(
      'This account can read no Search Console property. Sign in with the account that owns kalends.me in Search Console.',
    );
  }
  if (copied) {
    console.log(
      '\nThe GSC_OAUTH secret is on your clipboard. GitHub → Settings → Secrets and variables → Actions → New repository secret: name GSC_OAUTH, paste. Then copy something else, to clear the clipboard.',
    );
  } else {
    console.log(
      '\nNo clipboard tool found. This is the GSC_OAUTH secret; paste it into GitHub and clear your terminal:\n',
    );
    console.log(secret);
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  if (url.pathname !== '/') {
    response.writeHead(404).end();
    return;
  }
  const reply = (status, text) => {
    response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
    response.end(text);
  };
  try {
    if (url.searchParams.get('state') !== state) {
      throw new Error('The answer from Google did not match. Run this again.');
    }
    const error = url.searchParams.get('error');
    if (error) throw new Error(`Google said: ${error}`);
    await finish(url.searchParams.get('code'), redirectUri);
    reply(200, 'Done. You can close this tab and go back to the terminal.');
    server.close();
  } catch (error) {
    reply(400, error.message);
    console.error(`\n${error.message}`);
    server.close();
    process.exitCode = 1;
  }
});

let redirectUri;
server.listen(0, '127.0.0.1', () => {
  redirectUri = `http://127.0.0.1:${server.address().port}`;
  const url = `${AUTH_URL}?${new URLSearchParams({
    client_id,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })}`;
  console.log(
    'Opening Google in your browser. If nothing opens, paste this address into it:\n',
  );
  console.log(url);
  openBrowser(url);
});
