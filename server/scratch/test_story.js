import { geminiService } from '../src/services/gemini.service.js';

async function test() {
  try {
    console.log('Testing geminiService.generateStory (Mock mode)...');
    const result = await geminiService.generateStory('Kyoto', 'Zen Garden of Reflection', 'historical');
    console.log('Result:', JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('CRITICAL ERROR:', error);
    process.exit(1);
  }
}

test();
