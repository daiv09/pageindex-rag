import { NextRequest, NextResponse } from "next/server";
import { scrapeDockerDocs } from "@/lib/scraper";
import { generateDockerPdf } from "@/lib/pdf-gen";
import axios from "axios";
import FormData from "form-data";

const PAGEINDEX_API_KEY = process.env.PAGEINDEX_API_KEY;

export async function POST(req: NextRequest) {
  if (!PAGEINDEX_API_KEY) {
    return NextResponse.json({ error: "PAGEINDEX_API_KEY not set in .env" }, { status: 500 });
  }

  try {
    console.log("Starting Docker scraping...");
    const sections = await scrapeDockerDocs();
    
    console.log("Generating PDF...");
    const pdfBuffer = await generateDockerPdf(sections);

    console.log("Submitting to PageIndex...");
    const form = new FormData();
    // Using a Buffer with form-data in Node.js requires explicit filename and contentType
    form.append('file', pdfBuffer, { 
      filename: 'docker-docs.pdf', 
      contentType: 'application/pdf' 
    });

    const response = await axios.post('https://api.pageindex.ai/doc/', form, {
      headers: {
        ...form.getHeaders(),
        'api_key': PAGEINDEX_API_KEY.trim() // FIXED: Use underscore and trim any whitespace
      }
    });

    const { doc_id } = response.data;
    console.log("Submitted to PageIndex. doc_id:", doc_id);

    return NextResponse.json({ doc_id });
  } catch (error: any) {
    // Better error logging to see the exact response from PageIndex
    const errorData = error.response?.data || error.message;
    console.error("Ingestion error:", errorData);
    return NextResponse.json({ error: errorData }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const doc_id = searchParams.get('doc_id');

  if (!doc_id) return NextResponse.json({ error: "Missing doc_id" }, { status: 400 });

  try {
    // Endpoint for status often requires the ID in the path or as a param
    const response = await axios.get(`https://api.pageindex.ai/doc/${doc_id}/`, {
      headers: { 'api_key': PAGEINDEX_API_KEY } // FIXED: Consistent header name
    });
    return NextResponse.json(response.data);
  } catch (error: any) {
    console.error("Status check error:", error.response?.data || error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}