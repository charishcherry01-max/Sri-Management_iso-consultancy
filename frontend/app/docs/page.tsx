"use client";

import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/GlassCard";
import {
  Lock,
  User,
  Eye,
  EyeOff,
  LogOut,
  FileText,
  Download,
  ExternalLink,
  Search,
  ShieldCheck,
  Building2,
  FolderOpen,
  Loader2,
  AlertCircle,
  Clock,
  Award,
  Phone,
} from "lucide-react";
import {
  DOCUMENT_CATEGORIES,
  formatFileSize,
  getFileBadgeLabel,
} from "@/lib/portalConstants";

interface ClientProfile {
  id: string;
  companyName: string;
  username: string;
  isoStandard: string;
  contactPerson?: string | null;
}

interface ClientDocument {
  id: string;
  title: string;
  category: string;
  version: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export default function ClientDocsPortalPage() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [client, setClient] = useState<ClientProfile | null>(null);
  const [documents, setDocuments] = useState<ClientDocument[]>([]);

  // Login form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Portal filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const loadSession = async () => {
    try {
      setCheckingSession(true);
      const res = await fetch("/api/portal/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.authenticated) {
          setClient(data.client);
          setDocuments(data.documents || []);
          return;
        }
      }
      setClient(null);
      setDocuments([]);
    } catch {
      setClient(null);
    } finally {
      setCheckingSession(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);

    try {
      const res = await fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setLoginError(data.message || "Invalid username or password.");
        return;
      }

      setPassword("");
      await loadSession();
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/portal/logout", { method: "POST" });
    setClient(null);
    setDocuments([]);
    setUsername("");
    setPassword("");
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: documents.length };
    DOCUMENT_CATEGORIES.forEach((cat) => {
      counts[cat] = 0;
    });
    documents.forEach((doc) => {
      counts[doc.category] = (counts[doc.category] || 0) + 1;
    });
    return counts;
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const matchesCategory =
        selectedCategory === "All" || doc.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.file_name.toLowerCase().includes(q) ||
        doc.category.toLowerCase().includes(q) ||
        doc.version.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [documents, selectedCategory, searchQuery]);

  const isInlinePreviewable = (mimeType: string, fileName: string) => {
    const lower = fileName.toLowerCase();
    return (
      mimeType?.includes("pdf") ||
      mimeType?.startsWith("image/") ||
      lower.endsWith(".pdf") ||
      lower.endsWith(".png") ||
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg")
    );
  };

  return (
    <div className="pt-32 pb-24 min-h-screen">
      <div className="container mx-auto px-4 max-w-6xl">
        {checkingSession ? (
          <div className="flex flex-col items-center justify-center py-32 gap-4">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
            <p className="text-muted-foreground text-sm font-medium">
              Verifying secure client session...
            </p>
          </div>
        ) : !client ? (
          /* Client Login View */
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md mx-auto"
          >
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass border border-primary/30 mb-4">
                <ShieldCheck className="w-4 h-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  Encrypted Client Vault
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-heading font-extrabold text-white mb-2">
                Client Document Portal
              </h1>
              <p className="text-sm text-slate-300">
                Sign in with the credentials provided by Sri Management to view and download your ISO Manuals, SOPs, and Audit Reports.
              </p>
            </div>

            <GlassCard hoverEffect={false} className="p-8 border border-white/15 shadow-2xl">
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Client Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      placeholder="e.g. apex.pharma"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/40 border border-white/20 text-white placeholder:text-slate-500 focus:outline-none focus:border-primary transition-colors text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your portal password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-11 py-3 rounded-xl bg-black/40 border border-white/20 text-white placeholder:text-slate-500 focus:outline-none focus:border-primary transition-colors text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-primary to-blue-600 hover:from-blue-600 hover:to-primary text-white font-bold text-sm transition-all shadow-lg shadow-primary/25 flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loginLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>Access My Documents</span>
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-white/10 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  Don&apos;t have login details or need a password reset?
                </p>
                <a
                  href="tel:+918977402032"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:text-accent transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Contact Sri Management (+91 89774 02032)</span>
                </a>
              </div>
            </GlassCard>
          </motion.div>
        ) : (
          /* Authenticated Client Document Library */
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            {/* Header Card */}
            <GlassCard hoverEffect={false} className="p-6 sm:p-8 border border-primary/30">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Private Client Access
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 border border-primary/30 text-blue-300 text-xs font-bold">
                      <Award className="w-3.5 h-3.5" />
                      {client.isoStandard}
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-4xl font-heading font-extrabold text-white flex items-center gap-3">
                    <Building2 className="w-7 h-7 text-primary shrink-0 hidden sm:block" />
                    <span>{client.companyName}</span>
                  </h1>

                  <p className="text-xs sm:text-sm text-slate-300">
                    Signed in as <span className="font-bold text-white">@{client.username}</span>
                    {client.contactPerson ? ` • Contact: ${client.contactPerson}` : ""}
                    {" • "}
                    <span className="text-primary font-semibold">
                      {documents.length} {documents.length === 1 ? "Document" : "Documents"} Available
                    </span>
                  </p>
                </div>

                <button
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-red-500/20 border border-white/15 hover:border-red-500/40 text-white hover:text-red-200 text-xs font-bold transition-all self-start md:self-center"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </GlassCard>

            {/* Search + Category Filter Bar */}
            <div className="space-y-4">
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search manuals, SOPs, file names..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:border-primary text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {["All", ...DOCUMENT_CATEGORIES].map((cat) => {
                  const count = categoryCounts[cat] || 0;
                  if (cat !== "All" && count === 0) return null;
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                        active
                          ? "bg-primary text-white border-primary shadow-lg shadow-primary/25"
                          : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Documents Grid / Empty State */}
            {filteredDocuments.length === 0 ? (
              <GlassCard hoverEffect={false} className="py-20 text-center border-dashed border-2 border-white/15">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4">
                  <FolderOpen className="w-8 h-8 text-slate-400" />
                </div>
                <h2 className="text-xl font-bold text-white mb-2">
                  {documents.length === 0
                    ? "No Documents Uploaded Yet"
                    : "No Matching Documents"}
                </h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  {documents.length === 0
                    ? "Your Quality Manuals, SOPs, and ISO formats are being prepared by Sri Management. Check back shortly."
                    : "Try clearing your search or switching category filters."}
                </p>
              </GlassCard>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredDocuments.map((doc) => {
                  const canView = isInlinePreviewable(doc.mime_type, doc.file_name);
                  return (
                    <GlassCard
                      key={doc.id}
                      hoverEffect={false}
                      className="p-5 sm:p-6 border border-white/15 hover:border-primary/40 transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-primary/15 border border-primary/30 flex flex-col items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-primary" />
                          <span className="text-[9px] font-extrabold text-blue-300 mt-0.5">
                            {getFileBadgeLabel(doc.file_name)}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200 text-[11px] font-bold">
                              {doc.category}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                              {doc.version}
                            </span>
                          </div>

                          <h3 className="text-base sm:text-lg font-bold text-white leading-snug break-words">
                            {doc.title}
                          </h3>
                          <p className="text-xs text-slate-400 truncate mt-1" title={doc.file_name}>
                            {doc.file_name}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                        <div className="flex items-center gap-3 text-[11px] text-slate-400">
                          <span>{formatFileSize(doc.file_size)}</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(doc.uploaded_at).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {canView && (
                            <a
                              href={`/api/portal/documents/${doc.id}/download?mode=view`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>View</span>
                            </a>
                          )}
                          <a
                            href={`/api/portal/documents/${doc.id}/download`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary hover:bg-blue-600 text-white text-xs font-bold transition-colors shadow-md shadow-primary/20"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </a>
                        </div>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
