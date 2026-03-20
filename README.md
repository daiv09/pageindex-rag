# Vectorless Docker RAG Chatbot

A fast, local-first chatbot that answers Docker-related questions using BM25 retrieval from official Docker documentation.

## Features
- **Vectorless RAG**: No embeddings or vector databases. Uses BM25 lexical search.
- **PageIndexing**: Context-aware chunking based on document headings.
- **Grounded Answers**: Generation is strictly limited to retrieved documentation context.
- **Local Index**: BM25 index is built and stored locally.

## Why Vectorless RAG?
Traditional RAG often relies on vector embeddings which can be computationally expensive and may miss exact keyword matches (like specific CLI commands). Vectorless RAG using BM25:
1. **Ensures Lexical Precision**: Finds exact matches for Docker commands and terminology.
2. **Local-First & Fast**: Ranking is extremely fast and doesn't require a GPU or heavy local models.
3. **Structured Context**: By chunking based on headings, we preserve the semantic structure of the documentation.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file with your OpenRouter API Key:
   ```
   OPENROUTER_API_KEY=your_key_here
   ```

3. (Optional) Run ingestion to refresh the documentation:
   ```bash
   npx tsx src/ingest/scraper.ts
   ```

4. (Optional) Build the index:
   ```bash
   npx tsx src/index/builder.ts
   ```

## Usage

Ask a question using the CLI:
```bash
npx tsx src/cli/index.ts "What is Docker Compose?"
```

## Example Queries
- "What is Docker?"
- "How do I build an image?"
- "What is Docker Compose?"
- "How does docker run work?"
