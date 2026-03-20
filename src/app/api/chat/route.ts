import { NextRequest, NextResponse } from 'next/server';

const PAGEINDEX_API_KEY = process.env.PAGEINDEX_API_KEY;

export async function POST(req: NextRequest) {
  if (!PAGEINDEX_API_KEY) {
    return NextResponse.json({ error: "PAGEINDEX_API_KEY not set" }, { status: 500 });
  }
  
  try {
    const { messages, doc_id } = await req.json();
    const contextHistory = messages.slice(-6);

    if (!messages || !doc_id) {
      return NextResponse.json({ error: "Missing messages or doc_id" }, { status: 400 });
    }

    // Using native fetch to handle the stream proxying to the frontend
    const response = await fetch('https://api.pageindex.ai/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // FIXED: Changed 'api-key' to 'api_key'
        'api_key': PAGEINDEX_API_KEY.trim() 
      },
      body: JSON.stringify({
        messages:contextHistory,
        doc_id,
        stream: true,
        stream_metadata: true 
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`PageIndex API error: ${response.status}`, errorText);
      throw new Error(`PageIndex API error: ${response.status} ${errorText}`);
    }

    // Proxy the stream directly from PageIndex to your frontend
    return new NextResponse(response.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error("Chat API error:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}