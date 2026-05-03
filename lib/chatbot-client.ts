import axios from 'axios';

const CHATBOT_API_URL = process.env.CHATBOT_API_URL || 'http://localhost:5000';

export async function getChatbotReply(
  message: string,
  responseLanguage?: 'english' | 'sinhala'
): Promise<string> {
  try {
    const response = await axios.post(
      `${CHATBOT_API_URL}/chatbot/chat`,
      { message, responseLanguage },
      { timeout: 30000, headers: { 'Content-Type': 'application/json' } }
    );
    return response.data.reply || response.data.response || 'No response from chatbot.';
  } catch (error: any) {
    console.error('Chatbot API error:', error.message);
    if (error.code === 'ECONNREFUSED') {
      return 'Chatbot server is not running. Please start the Python chatbot server.';
    }
    return 'Sorry, an error occurred while processing your message. Please try again.';
  }
}
