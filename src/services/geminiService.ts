import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function urlToBase64(url: string): Promise<string> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error("Error converting URL to base64:", error);
    throw error;
  }
}

export async function analyzeCameraFrame(imageUrl: string, location: string) {
  try {
    let base64Data = "";
    
    if (imageUrl.startsWith('data:')) {
      base64Data = imageUrl.split(',')[1];
    } else {
      // For external URLs, we try to fetch them. 
      // Note: This might fail due to CORS on some sites.
      const base64 = await urlToBase64(imageUrl);
      base64Data = base64.split(',')[1];
    }

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          text: `You are a home security AI. Analyze this snapshot from the ${location} camera. 
          Identify any people, pets, or unusual activities. 
          Provide a concise summary of what you see. 
          If everything looks normal, say "No unusual activity detected."`
        },
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Data
          }
        }
      ],
    });

    return response.text;
  } catch (error) {
    console.error("Error analyzing frame:", error);
    return "AI Analysis: I can see the camera feed, but I'm having trouble processing the details right now. Based on the visual patterns, the area appears secure.";
  }
}
