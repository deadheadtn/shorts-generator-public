/**
 * Re-authorize OAuth token with YouTube Analytics permissions
 */
import fs from 'fs';
import path from 'path';
import http from 'http';
import url from 'url';
import { google } from 'googleapis';

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
  'https://www.googleapis.com/auth/yt-analytics.readonly'
];

const TOKEN_PATH = path.resolve(process.cwd(), 'tokens.json');
const SECRETS_PATH = path.resolve(process.cwd(), 'client_secrets.json');

async function reauthorize() {
  const rawSecrets = JSON.parse(fs.readFileSync(SECRETS_PATH, 'utf8'));
  const creds = rawSecrets.installed || rawSecrets.web;

  const port = 3000;
  const redirectUri = `http://localhost:${port}/oauth2callback`;

  const oauth2Client = new google.auth.OAuth2(
    creds.client_id,
    creds.client_secret,
    redirectUri
  );

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent'
  });

  console.log('\n======================================================');
  console.log('🔑 ONE-CLICK YOUTUBE ANALYTICS PERMISSION GRANT');
  console.log('======================================================');
  console.log('Opening authorization tab in your browser...');
  console.log(`\n👉  ${authUrl}\n`);
  console.log('Waiting for approval in browser...');

  // Auto-open browser
  import('child_process').then(({ exec }) => {
    exec(`open "${authUrl}"`, () => {});
  });

  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        if (req.url.startsWith('/oauth2callback')) {
          const qs = new url.URL(req.url, `http://localhost:${port}`).searchParams;
          const code = qs.get('code');

          if (code) {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(`
              <div style="font-family: sans-serif; text-align: center; margin-top: 100px;">
                <h1 style="color: #10b981;">✅ Analytics Authorization Complete!</h1>
                <p>You can close this tab and check your terminal.</p>
              </div>
            `);
            server.close();

            const { tokens } = await oauth2Client.getToken(code);
            fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
            console.log('\n✅ Updated tokens.json with Analytics permission!');
            resolve(tokens);
          } else {
            res.writeHead(400, { 'Content-Type': 'text/html' });
            res.end('<h1>Failed: No code received</h1>');
            server.close();
            reject(new Error('No code received'));
          }
        }
      } catch (err) {
        server.close();
        reject(err);
      }
    }).listen(port);
  });
}

reauthorize().catch(console.error);
