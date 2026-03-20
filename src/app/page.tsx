"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Bot, User, Loader2 } from "lucide-react";
import ReactMarkdown from 'react-markdown';

export default function ChatPage() {
    const [messages, setMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    // Use the ID from your successful log to avoid re-spending credits
    const [docId, setDocId] = useState<string | null>("pi-cmmz7s1np00coxtpf21bh8uae");

    // Default to "ready" if you know the ID is already processed, 
    // otherwise set to "indexing" to trigger the automatic status check.
    const [ingestStatus, setIngestStatus] = useState<"idle" | "scraping" | "indexing" | "ready" | "error">("ready");

    // Automatically check status on page load if we have a docId
    useEffect(() => {
        if (docId && ingestStatus === "indexing") {
            pollStatus(docId);
        }
    }, []);

    const startIngestion = async () => {
        setIngestStatus("scraping");
        try {
            const res = await fetch("/api/ingest", { method: "POST" });
            const data = await res.json();
            if (data.doc_id) {
                setDocId(data.doc_id);
                pollStatus(data.doc_id);
            } else {
                throw new Error(data.error || "Failed to get doc_id");
            }
        } catch (err) {
            console.error(err);
            setIngestStatus("error");
        }
    };

    const pollStatus = async (id: string) => {
        setIngestStatus("indexing");
        const interval = setInterval(async () => {
            try {
                const res = await fetch(`/api/ingest?doc_id=${id}`);
                const data = await res.json();

                console.log("Polling PageIndex status:", data.status);

                // PageIndex can return several variants of 'done'
                const isDone = ["completed", "ready", "success"].includes(data.status?.toLowerCase());
                const isFailed = ["error", "failed"].includes(data.status?.toLowerCase());

                if (isDone) {
                    setIngestStatus("ready");
                    clearInterval(interval);
                } else if (isFailed) {
                    setIngestStatus("error");
                    clearInterval(interval);
                }
            } catch (err) {
                console.error("Polling error:", err);
                // Don't clear interval on a simple network glitch, 
                // but you might want a retry limit here.
            }
        }, 3000);
    };

    const handleSend = async () => {
        if (!input.trim() || isLoading || ingestStatus !== "ready") return;

        // 1. Prepare messages for the UI (Clean version)
        const userMessage = { role: "user" as const, content: input };
        const newMessagesForUI = [...messages, userMessage];

        // 2. Prepare messages for the API (PageIndex compliant)
        // We "inject" instructions into the very first message if it's the start of the chat
        // or keep history if it's an ongoing chat.
        let apiMessages;
        if (messages.length === 0) {
            const systemPrefix = "Instructions: You are a Docker expert. Use the provided documentation to answer. Contextual Awareness: If I ask follow-up questions, refer to our history.\n\nQuestion: ";
            apiMessages = [{ role: "user" as const, content: systemPrefix + input }];
        } else {
            // Send only the last 6 messages to keep the "memory" without wasting credits
            apiMessages = [...messages.slice(-6), userMessage];
        }

        setMessages(newMessagesForUI);
        setInput("");
        setIsLoading(true);

        const assistantIndex = newMessagesForUI.length;
        setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                body: JSON.stringify({
                    messages: apiMessages,
                    doc_id: docId
                }),
            });

            if (!response.ok) throw new Error("Failed to fetch stream");

            const reader = response.body?.getReader();
            if (!reader) return;

            const decoder = new TextDecoder();
            let assistantContent = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                const lines = chunk.split("\n");

                for (const line of lines) {
                    const trimmedLine = line.trim();
                    if (!trimmedLine || trimmedLine === "data: [DONE]") continue;

                    const jsonString = trimmedLine.startsWith("data: ")
                        ? trimmedLine.replace("data: ", "")
                        : trimmedLine;

                    try {
                        const data = JSON.parse(jsonString);
                        const content =
                            data.choices?.[0]?.delta?.content ||
                            data.choices?.[0]?.text ||
                            data.content ||
                            "";

                        if (content) {
                            assistantContent += content;
                            setMessages((prev) => {
                                const next = [...prev];
                                if (next[assistantIndex]) {
                                    next[assistantIndex].content = assistantContent;
                                }
                                return next;
                            });
                        }
                    } catch (e) {
                        if (!jsonString.startsWith("{") && jsonString.length > 0) {
                            assistantContent += jsonString;
                            setMessages((prev) => {
                                const next = [...prev];
                                if (next[assistantIndex]) {
                                    next[assistantIndex].content = assistantContent;
                                }
                                return next;
                            });
                        }
                    }
                }
            }
        } catch (error) {
            console.error("Chat error:", error);
            setMessages((prev) => {
                const next = [...prev];
                if (next[assistantIndex]) {
                    next[assistantIndex].content = "Connection error. Check API keys and credits.";
                }
                return next;
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="min-h-screen flex flex-col items-center justify-center p-4 bg-[#0a0f1d] relative overflow-hidden">
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/20 blur-[120px] rounded-full" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/20 blur-[120px] rounded-full" />

            <div className="w-full max-w-4xl h-[85vh] flex flex-col glass rounded-2xl overflow-hidden relative z-10 shadow-2xl">
                <header className="p-6 border-b border-white/10 flex items-center gap-4 bg-white/5">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/40">
                        <Bot className="text-white" size={24} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-400">
                            Docker Documentation Bot
                        </h1>
                        <div className="flex items-center gap-2">
                            <p className="text-xs text-slate-400">Powered by PageIndex Vectorless RAG</p>
                            {ingestStatus !== "ready" && (
                                <span className="flex items-center gap-1 text-[10px] bg-white/5 px-2 py-0.5 rounded border border-white/10 uppercase tracking-widest text-blue-400 animate-pulse">
                                    {ingestStatus}
                                </span>
                            )}
                        </div>
                    </div>
                    {ingestStatus === "idle" && (
                        <button
                            onClick={startIngestion}
                            className="ml-auto px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium transition-colors shadow-lg shadow-blue-600/20"
                        >
                            Start Ingest
                        </button>
                    )}
                </header>

                <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-white/10">
                    <AnimatePresence>
                        {messages.length === 0 && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50"
                            >
                                <Bot size={48} />
                                <p className="text-lg">Ask me anything about Docker!</p>
                                <div className="flex gap-2 text-xs text-slate-300">
                                    <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10">"What is a Dockerfile?"</span>
                                    <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10">"How to clean up images?"</span>
                                </div>
                            </motion.div>
                        )}
                        {messages.map((m, i) => {
                            // 1. Extract citations using Regex
                            const citationMatches = [...m.content.matchAll(/\{"doc_name":\s*"(.*?)",\s*"pages":\s*"(.*?)"\}/g)];
                            const citations = citationMatches.map((match, index) => ({
                                id: index + 1,
                                name: match[1],
                                pages: match[2]
                            }));

                            // 2. Clean the text (Remove the JSON and Tool Queries)
                            const cleanContent = m.content
                                .replace(/\{"query":.*?\}/g, "")
                                .replace(/\{"doc_name":.*?\}/g, "")
                                .trim();

                            if (!cleanContent && m.role === "assistant") return null;

                            return (
                                <motion.div key={i} className={`flex gap-4 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                                    {/* Avatar code here... */}

                                    <div className="max-w-[85%] space-y-2">
                                        {/* CITATION BAR (The Perplexity Look) */}
                                        {m.role === "assistant" && citations.length > 0 && (
                                            <div className="flex flex-wrap gap-2 mb-2">
                                                {citations.map((cite) => (
                                                    <div
                                                        key={cite.id}
                                                        className="flex items-center gap-1.5 px-2 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] text-slate-400 hover:bg-white/10 transition-colors cursor-default"
                                                    >
                                                        <span className="flex items-center justify-center w-3 h-3 bg-blue-500/20 text-blue-400 rounded-sm font-bold">
                                                            {cite.id}
                                                        </span>
                                                        <span className="truncate max-w-[100px]">{cite.name}</span>
                                                        <span className="opacity-50">p.{cite.pages}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* ACTUAL MESSAGE CONTENT */}
                                        <div className={`inline-block px-4 py-3 rounded-2xl ${m.role === "user" ? "bg-blue-600 shadow-lg" : "bg-white/[0.03] border border-white/5"
                                            }`}>
                                            <div className="prose-minimal">
                                                <ReactMarkdown>{cleanContent}</ReactMarkdown>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })} 
                    </AnimatePresence>
                </div>

                <div className="p-6 bg-white/5 border-t border-white/10">
                    <div className="relative flex items-center">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleSend()}
                            disabled={ingestStatus !== "ready"}
                            placeholder={ingestStatus === "ready" ? "Ask a question..." : "Waiting for index..."}
                            className="w-full bg-white/5 border border-white/10 rounded-xl py-4 pl-6 pr-16 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all placeholder:text-slate-500 disabled:opacity-50"
                        />
                        <button
                            onClick={handleSend}
                            disabled={isLoading || !input.trim() || ingestStatus !== "ready"}
                            className="absolute right-2 p-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-blue-600/20"
                        >
                            {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
                        </button>
                    </div>
                </div>
            </div>
        </main>
    );
}