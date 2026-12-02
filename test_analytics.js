import fs from 'fs';
import { google } from 'googleapis';

async function testAnalytics() {
  const secretPath = fs.existsSync('client_secrets.json') ? 'client_secrets.json' : null;
  const rawSecrets = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
  const creds = rawSecrets.installed || rawSecrets.web;
  const tokens = JSON.parse(fs.readFileSync('tokens.json', 'utf8'));

  const oauth2Client = new google.auth.OAuth2(
    creds.client_id,
    creds.client_secret,
    'http://localhost:3000/oauth2callback'
  );
  oauth2Client.setCredentials(tokens);

  const ytAnalytics = google.youtubeAnalytics({ version: 'v2', auth: oauth2Client });

  // Query channel reports
  const today = new Date().toISOString().split('T')[0];
  const startDate = '2026-11-01';

  try {
    const res = await ytAnalytics.reports.query({
      ids: 'channel==MINE',
      startDate: startDate,
      endDate: today,
      metrics: 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained',
      dimensions: 'video',
      sort: '-views',
      maxResults: 10
    });
    console.log('Analytics Response:', JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.log('Analytics API Error:', err.message);
  }
}

testAnalytics();
