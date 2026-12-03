"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/GlassCard";
import {
  Lock,
  Shield,
  Users,
  UserPlus,
  Upload,
  FileText,
  Trash2,
  Download,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  Power,
  LogOut,
  Copy,
  Check,
  Wand2,
  FolderOpen,
  Bell,
} from "lucide-react";
import {
  DOCUMENT_CATEGORIES,
  ISO_STANDARD_OPTIONS,
  formatFileSize,
  getFileBadgeLabel,
} from "@/lib/portalConstants";

interface PortalClient {
  id: string;
  company_name: string;
  username: string;
  iso_standard: string;
  contact_person: string | null;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
  document_count?: number;
}

interface ClientDocument {
  id: string;
  client_id: string;
  title: string;
  category: string;
  version: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

function generateStrongPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "Sri@";
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function suggestUsername(company: string): string {
  return company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 28);
}

export default function AdminDocsManagerPage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(true);

  const [pin, setPin] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Clients & Documents
  const [clients, setClients] = useState<PortalClient[]>([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [clientSearch, setClientSearch] = useState("");

  const [documents, setDocuments] = useState<ClientDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Feedback banner
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Add client form
  const [showAddClient, setShowAddClient] = useState(false);
  const [newCompany, setNewCompany] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [usernameManuallyEdited, setUsernameManuallyEdited] = useState(false);
  const [newPassword, setNewPassword] = useState(() => generateStrongPassword());
  const [newStandard, setNewStandard] = useState<string>(ISO_STANDARD_OPTIONS[0]);
  const [newContact, setNewContact] = useState("");
  const [creatingClient, setCreatingClient] = useState(false);

  // Copy credentials feedback
  const [lastCreatedCreds, setLastCreatedCreds] = useState<{
    companyName: string;
    username: string;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Reset password state
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [resettingPassword, setResettingPassword] = useState(false);

  // Upload document form
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState<string>(DOCUMENT_CATEGORIES[0]);
  const [docVersion, setDocVersion] = useState("Rev 1.0");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.company_name.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.iso_standard.toLowerCase().includes(q)
    );
  }, [clients, clientSearch]);

  const checkAdminAuth = async () => {
    try {
      setCheckingAuth(true);
      const res = await fetch("/api/portal/admin/auth", { cache: "no-store" });
      const data = await res.json();
      setIsAuthenticated(Boolean(data.authenticated));
      setSupabaseConfigured(Boolean(data.supabaseConfigured));
    } catch {
      setIsAuthenticated(false);
    } finally {
      setCheckingAuth(false);
    }
  };

  const fetchClients = async () => {
    try {
      setLoadingClients(true);
      const res = await fetch("/api/portal/admin/clients", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setClients(data.data || []);
        if (!selectedClientId && data.data && data.data.length > 0) {
          setSelectedClientId(data.data[0].id);
        }
      } else if (res.status === 503) {
        setSupabaseConfigured(false);
      }
    } catch {
      setBanner({ type: "error", text: "Failed to load client list." });
    } finally {
      setLoadingClients(false);
    }
  };

  const fetchClientDocs = async (clientId: string) => {
    try {
      setLoadingDocs(true);
      const res = await fetch(`/api/portal/admin/documents?clientId=${encodeURIComponent(clientId)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDocuments(data.data || []);
      }
    } catch {
      setDocuments([]);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    checkAdminAuth();
  }, []);

  useEffect(() => {
    if (isAuthenticated && supabaseConfigured) {
      fetchClients();
    }
  }, [isAuthenticated, supabaseConfigured]);

  useEffect(() => {
    if (selectedClientId && isAuthenticated && supabaseConfigured) {
      fetchClientDocs(selectedClientId);
    } else {
      setDocuments([]);
    }
    setShowResetPassword(false);
    setResetPasswordValue("");
  }, [selectedClientId, isAuthenticated, supabaseConfigured]);

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await fetch("/api/portal/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAuthError(data.message || "Incorrect Staff PIN.");
        return;
      }
      setIsAuthenticated(true);
      setSupabaseConfigured(Boolean(data.supabaseConfigured));
      setPin("");
    } catch {
      setAuthError("Network error while verifying PIN.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogout = async () => {
    await fetch("/api/portal/admin/auth", { method: "DELETE" });
    setIsAuthenticated(false);
    setClients([]);
    setDocuments([]);
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setCreatingClient(true);
    try {
      const res = await fetch("/api/portal/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: newCompany,
          username: newUsername,
          password: newPassword,
          isoStandard: newStandard,
          contactPerson: newContact,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: "error", text: data.message || "Could not create client." });
        return;
      }

      setClients((prev) => [data.data, ...prev]);
      setSelectedClientId(data.data.id);
      setLastCreatedCreds({
        companyName: data.data.company_name,
        username: data.data.username,
        password: newPassword,
      });
      setBanner({
        type: "success",
        text: `Created client account "${data.data.company_name}" (@${data.data.username}). Copy their login details below to share with them.`,
      });

      setShowAddClient(false);
      setNewCompany("");
      setNewUsername("");
      setUsernameManuallyEdited(false);
      setNewPassword(generateStrongPassword());
      setNewContact("");
    } catch {
      setBanner({ type: "error", text: "Network error while creating client." });
    } finally {
      setCreatingClient(false);
    }
  };

  const handleToggleActive = async (client: PortalClient) => {
    setBanner(null);
    try {
      const res = await fetch(`/api/portal/admin/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !client.is_active }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setClients((prev) =>
          prev.map((c) => (c.id === client.id ? { ...c, is_active: data.data.is_active } : c))
        );
        setBanner({
          type: "success",
          text: `${client.company_name} is now ${data.data.is_active ? "Active" : "Paused"}.`,
        });
      }
    } catch {
      setBanner({ type: "error", text: "Failed to update client status." });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    setBanner(null);
    setResettingPassword(true);
    try {
      const res = await fetch(`/api/portal/admin/clients/${selectedClient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: resetPasswordValue }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: "error", text: data.message || "Failed to reset password." });
        return;
      }

      setLastCreatedCreds({
        companyName: selectedClient.company_name,
        username: selectedClient.username,
        password: resetPasswordValue,
      });
      setBanner({
        type: "success",
        text: `Password updated for @${selectedClient.username}. Copy the new credentials below.`,
      });
      setShowResetPassword(false);
      setResetPasswordValue("");
    } catch {
      setBanner({ type: "error", text: "Network error resetting password." });
    } finally {
      setResettingPassword(false);
    }
  };

  const handleDeleteClient = async (client: PortalClient) => {
    const ok = window.confirm(
      `Delete "${client.company_name}" (@${client.username}) and ALL their uploaded documents permanently?`
    );
    if (!ok) return;

    setBanner(null);
    try {
      const res = await fetch(`/api/portal/admin/clients/${client.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: "error", text: data.message || "Failed to delete client." });
        return;
      }

      const remaining = clients.filter((c) => c.id !== client.id);
      setClients(remaining);
      setSelectedClientId(remaining.length > 0 ? remaining[0].id : null);
      setBanner({ type: "success", text: `Deleted client "${client.company_name}".` });
    } catch {
      setBanner({ type: "error", text: "Network error deleting client." });
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setDocFile(file);
    if (file && !docTitle.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
      setDocTitle(baseName);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !docFile) return;

    setBanner(null);
    setUploadingDoc(true);
    try {
      const formData = new FormData();
      formData.append("clientId", selectedClient.id);
      formData.append("title", docTitle.trim());
      formData.append("category", docCategory);
      formData.append("version", docVersion.trim() || "Rev 1.0");
      formData.append("file", docFile);

      const res = await fetch("/api/portal/admin/documents", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setBanner({ type: "error", text: data.message || "Upload failed." });
        return;
      }

      setDocuments((prev) => [data.data, ...prev]);
      setClients((prev) =>
        prev.map((c) =>
          c.id === selectedClient.id
            ? { ...c, document_count: (c.document_count || 0) + 1 }
            : c
        )
      );
      setBanner({
        type: "success",
        text: `Uploaded "${data.data.title}" for ${selectedClient.company_name}.`,
      });

      setDocTitle("");
      setDocFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch {
      setBanner({ type: "error", text: "Network error while uploading file." });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (doc: ClientDocument) => {
    const ok = window.confirm(`Delete "${doc.title}" (${doc.file_name})?`);
    if (!ok) return;

    setBanner(null);
    try {
      const res = await fetch(`/api/portal/admin/documents/${doc.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: "error", text: data.message || "Failed to delete document." });
        return;
      }

      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setClients((prev) =>
        prev.map((c) =>
          c.id === doc.client_id
            ? { ...c, document_count: Math.max(0, (c.document_count || 1) - 1) }
            : c
        )
      );
      setBanner({ type: "success", text: `Deleted "${doc.title}".` });
    } catch {
      setBanner({ type: "error", text: "Network error deleting document." });
    }
  };

  const copyCredentialsMessage = async () => {
    if (!lastCreatedCreds) return;
    const portalUrl =
      typeof window !== "undefined" ? `${window.location.origin}/docs` : "https://www.srimanagement.in/docs";
    const text = `Sri Management - Client Document Portal\nCompany: ${lastCreatedCreds.companyName}\nPortal Link: ${portalUrl}\nUsername: ${lastCreatedCreds.username}\nPassword: ${lastCreatedCreds.password}`;
    await navigator.clipboard.writeText(text);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2500);
  };

  return (
    <div className="pt-32 pb-24 min-h-screen">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass border border-primary/30 mb-3">
              <Shield className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Staff Document Vault Manager
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-heading font-extrabold text-white">
              Client Manuals &amp; SOPs Admin
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Create client logins and upload private Quality Manuals, SOPs, Forms, and Audit Reports.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start">
            <Link
              href="/notice"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-200 transition-colors"
            >
              <Bell className="w-3.5 h-3.5 text-primary" />
              <span>Notice Manager</span>
            </Link>
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/30 text-xs font-bold text-blue-300 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Client Login</span>
            </Link>
            {isAuthenticated && (
              <button
                onClick={handleAdminLogout}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-red-500/20 border border-white/15 text-xs font-bold text-white transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Lock</span>
              </button>
            )}
          </div>
        </div>

        {checkingAuth ? (
          <div className="flex justify-center py-28">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : !isAuthenticated ? (
          /* Staff PIN Screen */
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-md mx-auto glass rounded-3xl p-8 border border-white/15 text-center shadow-2xl"
          >
            <div className="w-14 h-14 rounded-2xl bg-primary/20 border border-primary/30 flex items-center justify-center mx-auto mb-5 text-primary">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-heading font-bold text-white mb-2">Enter Staff PIN</h2>
            <p className="text-sm text-slate-300 mb-6">
              Unlock the Client Document Manager to create client accounts and upload ISO files.
            </p>

            <form onSubmit={handlePinLogin} className="space-y-4">
              <input
                type="password"
                required
                placeholder="Enter Staff PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                autoFocus
                className="w-full text-center tracking-widest text-xl px-4 py-3 rounded-xl bg-black/40 border border-white/20 text-white placeholder:text-slate-500 focus:outline-none focus:border-primary"
              />
              {authError && (
                <div className="flex items-center justify-center gap-2 text-red-400 text-xs font-medium">
                  <AlertCircle className="w-4 h-4" />
                  <span>{authError}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-xl bg-primary hover:bg-blue-600 text-white font-bold text-sm transition-all flex items-center justify-center gap-2"
              >
                {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Unlock Document Manager"}
              </button>
            </form>
          </motion.div>
        ) : !supabaseConfigured ? (
          /* Setup Required Notice */
          <GlassCard hoverEffect={false} className="p-8 border border-amber-500/40 bg-amber-500/10">
            <div className="flex items-start gap-4">
              <AlertCircle className="w-6 h-6 text-amber-400 shrink-0 mt-1" />
              <div className="space-y-3 text-sm text-slate-200">
                <h2 className="text-xl font-bold text-white">Supabase Keys Required to Activate Vault</h2>
                <p>
                  Your Document Portal UI and API routes are ready! To connect your new Supabase project:
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                  <li>
                    Add <code className="text-amber-300">NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
                    <code className="text-amber-300">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
                    <code className="text-amber-300">SUPABASE_SERVICE_ROLE_KEY</code> to{" "}
                    <code>frontend/.env.local</code> (and Vercel Environment Variables).
                  </li>
                  <li>
                    Run the SQL script in <code>frontend/supabase-portal-setup.sql</code> inside your Supabase SQL Editor.
                  </li>
                  <li>Restart/redeploy your app and refresh this page.</li>
                </ol>
              </div>
            </div>
          </GlassCard>
        ) : (
          <div className="space-y-6">
            {/* Status Banner */}
            {banner && (
              <div
                className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-sm font-medium ${
                  banner.type === "success"
                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-200"
                    : "bg-red-500/15 border-red-500/30 text-red-200"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {banner.type === "success" ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                  )}
                  <span>{banner.text}</span>
                </div>
                <button
                  onClick={() => setBanner(null)}
                  className="text-xs underline opacity-80 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Newly created / reset credentials helper */}
            {lastCreatedCreds && (
              <GlassCard hoverEffect={false} className="p-5 border border-emerald-500/40 bg-emerald-500/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs sm:text-sm">
                    <p className="font-bold text-emerald-300">
                      Ready to Share Login Credentials — {lastCreatedCreds.companyName}
                    </p>
                    <p className="text-slate-200">
                      Username: <code className="px-1.5 py-0.5 rounded bg-black/40 text-white font-bold">{lastCreatedCreds.username}</code>
                      {"  •  "}
                      Password: <code className="px-1.5 py-0.5 rounded bg-black/40 text-white font-bold">{lastCreatedCreds.password}</code>
                    </p>
                  </div>
                  <button
                    onClick={copyCredentialsMessage}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors self-start sm:self-center"
                  >
                    {copiedCreds ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCreds ? "Copied!" : "Copy Message for WhatsApp"}</span>
                  </button>
                </div>
              </GlassCard>
            )}

            {/* Main 2-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Clients List */}
              <div className="lg:col-span-5 space-y-4">
                <GlassCard hoverEffect={false} className="p-5 border border-white/15 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <Users className="w-5 h-5 text-primary" />
                      <span>Clients ({clients.length})</span>
                    </h2>
                    <button
                      onClick={() => setShowAddClient(!showAddClient)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-blue-600 text-white text-xs font-bold transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{showAddClient ? "Close Form" : "Add Client"}</span>
                    </button>
                  </div>

                  {/* Add Client Form */}
                  {showAddClient && (
                    <form
                      onSubmit={handleCreateClient}
                      className="p-4 rounded-2xl bg-black/40 border border-primary/30 space-y-3"
                    >
                      <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                        New Client Account
                      </h3>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Company Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Apex Pharma Pvt Ltd"
                          value={newCompany}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewCompany(val);
                            if (!usernameManuallyEdited) {
                              setNewUsername(suggestUsername(val));
                            }
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Username *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="apex.pharma"
                            value={newUsername}
                            onChange={(e) => {
                              setUsernameManuallyEdited(true);
                              setNewUsername(e.target.value.toLowerCase());
                            }}
                            className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Password *
                          </label>
                          <div className="flex gap-1">
                            <input
                              type="text"
                              required
                              minLength={6}
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                            />
                            <button
                              type="button"
                              title="Generate password"
                              onClick={() => setNewPassword(generateStrongPassword())}
                              className="px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
                            >
                              <Wand2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            ISO Standard
                          </label>
                          <select
                            value={newStandard}
                            onChange={(e) => setNewStandard(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-[#0d172c] border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                          >
                            {ISO_STANDARD_OPTIONS.map((std) => (
                              <option key={std} value={std}>
                                {std}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                            Contact Person (Optional)
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Rajesh Kumar"
                            value={newContact}
                            onChange={(e) => setNewContact(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={creatingClient}
                        className="w-full py-2.5 rounded-xl bg-primary hover:bg-blue-600 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2"
                      >
                        {creatingClient ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          "Create Client Account"
                        )}
                      </button>
                    </form>
                  )}

                  {/* Search Clients */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search clients..."
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/5 border border-white/15 text-white placeholder:text-slate-400 text-xs focus:outline-none focus:border-primary"
                    />
                  </div>

                  {/* Client List */}
                  {loadingClients ? (
                    <div className="py-10 flex justify-center">
                      <Loader2 className="w-6 h-6 text-primary animate-spin" />
                    </div>
                  ) : filteredClients.length === 0 ? (
                    <p className="text-center text-xs text-slate-400 py-8">
                      No clients found. Click &ldquo;Add Client&rdquo; above to create your first client login.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                      {filteredClients.map((client) => {
                        const isSelected = client.id === selectedClientId;
                        return (
                          <button
                            key={client.id}
                            onClick={() => setSelectedClientId(client.id)}
                            className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                              isSelected
                                ? "bg-primary/20 border-primary shadow-md shadow-primary/15"
                                : "bg-white/[0.03] border-white/10 hover:bg-white/[0.07]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-bold text-sm text-white truncate">
                                  {client.company_name}
                                </p>
                                <p className="text-xs text-slate-400 truncate">
                                  @{client.username} • {client.iso_standard}
                                </p>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                  client.is_active
                                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                    : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                }`}
                              >
                                {client.is_active ? "Active" : "Paused"}
                              </span>
                            </div>
                            <p className="text-[11px] text-primary/90 font-semibold mt-1.5">
                              {client.document_count ?? 0} documents
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </GlassCard>
              </div>

              {/* Right: Selected Client Documents + Uploader */}
              <div className="lg:col-span-7 space-y-6">
                {!selectedClient ? (
                  <GlassCard hoverEffect={false} className="py-24 text-center border-dashed border-2 border-white/15">
                    <FolderOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                    <p className="text-base font-bold text-white">Select or Add a Client</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Choose a client on the left to upload their Manuals, SOPs, and ISO files.
                    </p>
                  </GlassCard>
                ) : (
                  <>
                    {/* Selected Client Controls */}
                    <GlassCard hoverEffect={false} className="p-6 border border-white/15 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h2 className="text-xl font-bold text-white">
                            {selectedClient.company_name}
                          </h2>
                          <p className="text-xs text-slate-300 mt-0.5">
                            Username: <span className="font-bold text-white">@{selectedClient.username}</span>
                            {" • "}
                            {selectedClient.iso_standard}
                            {selectedClient.contact_person ? ` • ${selectedClient.contact_person}` : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => {
                              setShowResetPassword(!showResetPassword);
                              setResetPasswordValue(generateStrongPassword());
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-primary" />
                            <span>Reset Password</span>
                          </button>

                          <button
                            onClick={() => handleToggleActive(selectedClient)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                              selectedClient.is_active
                                ? "bg-amber-500/15 border-amber-500/30 text-amber-200 hover:bg-amber-500/25"
                                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/25"
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{selectedClient.is_active ? "Pause Access" : "Activate"}</span>
                          </button>

                          <button
                            onClick={() => handleDeleteClient(selectedClient)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-bold text-red-200"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>

                      {showResetPassword && (
                        <form
                          onSubmit={handleResetPassword}
                          className="p-4 rounded-xl bg-black/40 border border-primary/30 flex flex-col sm:flex-row gap-3 items-end"
                        >
                          <div className="flex-1 w-full">
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              New Password for @{selectedClient.username}
                            </label>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                required
                                minLength={6}
                                value={resetPasswordValue}
                                onChange={(e) => setResetPasswordValue(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                              />
                              <button
                                type="button"
                                onClick={() => setResetPasswordValue(generateStrongPassword())}
                                className="px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                                title="Generate new password"
                              >
                                <Wand2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <button
                            type="submit"
                            disabled={resettingPassword}
                            className="px-4 py-2 rounded-lg bg-primary hover:bg-blue-600 text-white text-xs font-bold whitespace-nowrap"
                          >
                            {resettingPassword ? "Saving..." : "Save Password"}
                          </button>
                        </form>
                      )}
                    </GlassCard>

                    {/* Upload Document Card */}
                    <GlassCard hoverEffect={false} className="p-6 border border-primary/30 space-y-4">
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <Upload className="w-4 h-4 text-primary" />
                        <span>Upload Manual / SOP for {selectedClient.company_name}</span>
                      </h3>

                      <form onSubmit={handleUploadDocument} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              Document Title *
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. Quality Management Manual"
                              value={docTitle}
                              onChange={(e) => setDocTitle(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              Version
                            </label>
                            <input
                              type="text"
                              placeholder="Rev 1.0"
                              value={docVersion}
                              onChange={(e) => setDocVersion(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              Category
                            </label>
                            <select
                              value={docCategory}
                              onChange={(e) => setDocCategory(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d172c] border border-white/15 text-white text-xs focus:outline-none focus:border-primary"
                            >
                              {DOCUMENT_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                              Select File (PDF, Word, Excel, Image — max 25 MB) *
                            </label>
                            <input
                              ref={fileInputRef}
                              type="file"
                              required
                              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg"
                              onChange={handleFileSelected}
                              className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-primary/20 file:text-blue-200 hover:file:bg-primary/30 cursor-pointer"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={uploadingDoc || !docFile}
                          className="w-full py-3 rounded-xl bg-gradient-to-r from-primary to-blue-600 hover:from-blue-600 hover:to-primary text-white font-bold text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          {uploadingDoc ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Uploading to Encrypted Vault...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-4 h-4" />
                              <span>Upload Document</span>
                            </>
                          )}
                        </button>
                      </form>
                    </GlassCard>

                    {/* Uploaded Documents Table */}
                    <GlassCard hoverEffect={false} className="p-6 border border-white/15 space-y-4">
                      <h3 className="text-base font-bold text-white">
                        Uploaded Documents ({documents.length})
                      </h3>

                      {loadingDocs ? (
                        <div className="py-10 flex justify-center">
                          <Loader2 className="w-6 h-6 text-primary animate-spin" />
                        </div>
                      ) : documents.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">
                          No files uploaded for {selectedClient.company_name} yet. Use the upload form above.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {documents.map((doc) => (
                            <div
                              key={doc.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/10"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-lg bg-primary/15 border border-primary/30 flex flex-col items-center justify-center shrink-0">
                                  <FileText className="w-4 h-4 text-primary" />
                                  <span className="text-[8px] font-bold text-blue-300">
                                    {getFileBadgeLabel(doc.file_name)}
                                  </span>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-white truncate">
                                    {doc.title}
                                  </p>
                                  <p className="text-[11px] text-slate-400 truncate">
                                    {doc.category} • {doc.version} • {formatFileSize(doc.file_size)} •{" "}
                                    {new Date(doc.uploaded_at).toLocaleDateString("en-IN")}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <a
                                  href={`/api/portal/admin/documents/${doc.id}?mode=view`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                                  title="Preview"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                                <a
                                  href={`/api/portal/admin/documents/${doc.id}`}
                                  className="p-2 rounded-lg bg-primary/20 hover:bg-primary/40 text-blue-200"
                                  title="Download"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  onClick={() => handleDeleteDocument(doc)}
                                  className="p-2 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-300"
                                  title="Delete Document"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </GlassCard>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
