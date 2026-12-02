import fs from 'fs';
import { google } from 'googleapis';

async function checkChannel() {
  const secretPath = fs.existsSync('client_secrets.json') ? 'client_secrets.json' : null;
  if (!secretPath || !fs.existsSync('tokens.json')) {
    console.error('Missing credentials or tokens.');
    process.exit(1);
  }

  const rawSecrets = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
  const creds = rawSecrets.installed || rawSecrets.web;
  const tokens = JSON.parse(fs.readFileSync('tokens.json', 'utf8'));

  const oauth2Client = new google.auth.OAuth2(
    creds.client_id,
    creds.client_secret,
    'http://localhost:3000/oauth2callback'
  );
  oauth2Client.setCredentials(tokens);

  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });

  console.log('--- Fetching Channel Info ---');
  const channelRes = await youtube.channels.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    mine: true
  });

  if (!channelRes.data.items || channelRes.data.items.length === 0) {
    console.log('No channel found for authenticated user.');
    return;
  }

  const channel = channelRes.data.items[0];
  console.log(`Channel Title:  ${channel.snippet.title}`);
  console.log(`Custom URL:     ${channel.snippet.customUrl || 'None'}`);
  console.log(`Subscribers:    ${channel.statistics.subscriberCount}`);
  console.log(`Total Views:    ${channel.statistics.viewCount}`);
  console.log(`Total Videos:   ${channel.statistics.videoCount}`);

  const uploadsPlaylistId = channel.contentDetails.relatedPlaylists.uploads;
  if (uploadsPlaylistId) {
    console.log('\n--- Recent Uploaded Videos ---');
    const playlistRes = await youtube.playlistItems.list({
      part: ['snippet', 'contentDetails'],
      playlistId: uploadsPlaylistId,
      maxResults: 10
    });

    const videoIds = playlistRes.data.items.map(item => item.contentDetails.videoId);
    if (videoIds.length > 0) {
      const videosRes = await youtube.videos.list({
        part: ['snippet', 'statistics', 'status'],
        id: videoIds
      });

      for (const v of videosRes.data.items) {
        console.log(`• [${v.status.privacyStatus.toUpperCase()}] ${v.snippet.title}`);
        console.log(`   ID: ${v.id} | Views: ${v.statistics.viewCount || 0} | Likes: ${v.statistics.likeCount || 0} | Comments: ${v.statistics.commentCount || 0}`);
        console.log(`   Published: ${v.snippet.publishedAt}`);
      }
    }
  }
}

checkChannel().catch(err => {
  console.error('API Error:', err.message);
  process.exit(1);
});
