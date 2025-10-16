const path = require('path');
// Import our Express dependency
const express = require('express');
// Create a new server instance
const app = express();

// server.js (Node.js Express Backend)

// --- MODULE IMPORTS ---
const multer = require('multer');
const fs = require('fs');
const { GoogleGenAI } = require('@google/genai');

// --- INITIALIZATION ---
const port = 3000;
// Configure Multer for file uploads (stores files in memory)
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Initialize the Gemini AI client
// Assumes GEMINI_API_KEY is set in your environment variables
const ai = new GoogleGenAI({}); 

// --- HELPER FUNCTION: Convert Buffer to GenerativePart ---
/**
 * Converts a Multer file buffer into a Gemini-compatible GenerativePart object.
 * @param {Buffer} buffer The file buffer.
 * @param {string} mimeType The file's MIME type.
 * @returns {{inlineData: {data: string, mimeType: string}}}
 */
function fileToGenerativePart(buffer, mimeType) {
    return {
        inlineData: {
            data: buffer.toString("base64"), // Base64 encode the file data
            mimeType,
        },
    };
}

// --- BACKEND ROUTE HANDLER ---
// Handle POST request to '/submit-resume'
// The 'upload.single('fileUpload')' middleware handles the file and form data
app.post('/submit-resume', upload.single('fileUpload'), async (req, res) => {
    // 1. Get form data from the request body
    const jobDescription = req.body.jobDesc;

    // 2. Get file data from the request object
    const resumeFile = req.file;

    // --- Input Validation ---
    if (!jobDescription || !resumeFile) {
        return res.status(400).json({ error: "Missing job description or resume file." });
    }

    // --- Gemini API Call Logic ---
    try {
        // Convert the uploaded file buffer to a part for the Gemini API
        const resumePart = fileToGenerativePart(
            resumeFile.buffer, 
            resumeFile.mimetype
        );

        // Construct the prompt for Gemini
        const prompt = `Review this resume based on the following job description: "${jobDescription}". 
        Provide a detailed analysis on how well the resume matches the job description, 
        highlighting 3 strong matches and 3 areas for improvement.`;

        // Call the Gemini model
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash", // Good model for multi-turn/multi-modal tasks
            contents: [
                { role: "user", parts: [resumePart, { text: prompt }] }
            ],
        });

        const reviewText = response.text;

        // 4. Send the Gemini review back to the client
        res.status(200).json({ 
            success: true, 
            review: reviewText, 
            message: "Resume successfully reviewed by Gemini." 
        });

    } catch (error) {
        console.error("Gemini API Error:", error);
        res.status(500).json({ 
            success: false, 
            error: "Failed to communicate with the Gemini API." 
        });
    }
});

// --- SERVER START ---
app.listen(port, () => {
    console.log(`Backend server listening at http://localhost:${port}`);
});
