"use client";

import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowRight,
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Code2,
  Command,
  GitBranch,
  Github,
  Layers3,
  LoaderCircle,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Star,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ArchitectureAnalysis } from "@/lib/types";

const languageColors: Record<string, string> = {
  TypeScript: "#4b9cf5",
  JavaScript: "#f5d147",
  Python: "#55a8de",
  Go: "#59c8d2",
  Rust: "#e89a5c",
  Java: "#ec745f",
  Ruby: "#ee6a6a",
  PHP: "#8b8ce8",
  "C#": "#9b78e4",
  "C++": "#72b7ef",
  CSS: "#d279e8",
  HTML: "#ef8b59",
  Other: "#7b8b9b",
};

function shortName(path: string) {
  return path.split("/").pop() ?? path;
}

function FileNode({ data }: { data: { label: string; subtitle: string; color: string } }) {
  return (
    <div className="file-node">
      <Handle type="target" position={Position.Left} />
      <span className="file-node-title"><i style={{ background: data.color }} />{data.label}</span>
      <span className="file-node-path">{data.subtitle}</span>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const nodeTypes = { file: FileNode };

function exportJson(analysis: ArchitectureAnalysis) {
  const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${analysis.repository.fullName.replace("/", "-")}-architecture.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function exportSvg(nodes: Node[], edges: Edge[], name: string) {
  if (nodes.length === 0) return;
  const pad = 60;
  const width = Math.max(...nodes.map((node) => (node.position.x as number) + 240), 600) + pad;
  const height = Math.max(...nodes.map((node) => (node.position.y as number) + 110), 400) + pad;
  const nodeMarkup = nodes.map((node) => {
    const x = node.position.x as number;
    const y = node.position.y as number;
    const label = String(node.data.label ?? "");
    const color = String(node.data.color ?? "#4b9cf5");
    const subtitle = String(node.data.subtitle ?? "");
    return `<g><rect x="${x}" y="${y}" width="220" height="76" rx="9" fill="#121a25" stroke="${color}" stroke-width="1.5"/><circle cx="${x + 16}" cy="${y + 19}" r="4" fill="${color}"/><text x="${x + 28}" y="${y + 23}" fill="#f2f6fa" font-family="Inter,Arial" font-size="12">${escapeXml(label)}</text><text x="${x + 14}" y="${y + 54}" fill="#8795a6" font-family="Inter,Arial" font-size="10">${escapeXml(subtitle)}</text></g>`;
  }).join("");
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edgeMarkup = edges.map((edge) => {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    if (!source || !target) return "";
    const x1 = (source.position.x as number) + 220;
    const y1 = (source.position.y as number) + 38;
    const x2 = target.position.x as number;
    const y2 = (target.position.y as number) + 38;
    return `<path d="M${x1} ${y1} C${x1 + 35} ${y1}, ${x2 - 35} ${y2}, ${x2} ${y2}" fill="none" stroke="#394a5d" stroke-width="1.5"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#0b1017"/>${edgeMarkup}${nodeMarkup}</svg>`;
  downloadBlob(svg, "image/svg+xml", `${name.replace("/", "-")}-architecture.svg`);
}

function escapeXml(value: string) {
  return value.replace(/[<>&'"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;",
  })[character]!);
}

function downloadBlob(value: BlobPart, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function exportPng(nodes: Node[], edges: Edge[], name: string) {
  if (nodes.length === 0) return;
  const pad = 60;
  const width = Math.max(...nodes.map((node) => (node.position.x as number) + 240), 600) + pad;
  const height = Math.max(...nodes.map((node) => (node.position.y as number) + 110), 400) + pad;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edgeMarkup = edges.map((edge) => {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    if (!source || !target) return "";
    const x1 = (source.position.x as number) + 220;
    const y1 = (source.position.y as number) + 38;
    const x2 = target.position.x as number;
    const y2 = (target.position.y as number) + 38;
    return `<path d="M${x1} ${y1} C${x1 + 35} ${y1}, ${x2 - 35} ${y2}, ${x2} ${y2}" fill="none" stroke="#394a5d" stroke-width="1.5"/>`;
  }).join("");
  const nodeMarkup = nodes.map((node) => {
    const x = node.position.x as number;
    const y = node.position.y as number;
    const color = String(node.data.color ?? "#4b9cf5");
    return `<g><rect x="${x}" y="${y}" width="220" height="76" rx="9" fill="#121a25" stroke="${color}" stroke-width="1.5"/><text x="${x + 14}" y="${y + 25}" fill="#f2f6fa" font-family="Arial" font-size="12">${escapeXml(String(node.data.label))}</text><text x="${x + 14}" y="${y + 54}" fill="#8795a6" font-family="Arial" font-size="10">${escapeXml(String(node.data.subtitle))}</text></g>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#0b1017"/>${edgeMarkup}${nodeMarkup}</svg>`;
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(2, 2);
    context.drawImage(image, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, "image/png", `${name.replace("/", "-")}-architecture.png`);
    });
  };
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildFolderTree(files: ArchitectureAnalysis["files"]) {
  const root: { name: string; path: string; children: Record<string, typeof root>; files: string[] } = {
    name: "",
    path: "",
    children: {},
    files: [],
  };
  for (const file of files) {
    const parts = file.path.split("/");
    let node = root;
    parts.forEach((part, index) => {
      if (index === parts.length - 1) node.files.push(file.path);
      else {
        node.children[part] ??= { name: part, path: parts.slice(0, index + 1).join("/"), children: {}, files: [] };
        node = node.children[part];
      }
    });
  }
  return root;
}

function Folder({ node, selected, onSelect, depth = 0 }: {
  node: ReturnType<typeof buildFolderTree>;
  selected: string;
  onSelect: (path: string) => void;
  depth?: number;
}) {
  const [open, setOpen] = useState(depth < 1);
  const folders = Object.values(node.children).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div>
      {node.name && (
        <button className="tree-row folder-row" style={{ paddingLeft: 12 + depth * 14 }} onClick={() => setOpen(!open)}>
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span>{node.name}</span>
        </button>
      )}
      {(open || !node.name) && (
        <div>
          {folders.map((folder) => <Folder key={folder.path} node={folder} selected={selected} onSelect={onSelect} depth={depth + (node.name ? 1 : 0)} />)}
          {node.files.map((path) => (
            <button key={path} className={`tree-row file-row ${selected === path ? "selected" : ""}`} style={{ paddingLeft: 25 + depth * 14 }} onClick={() => onSelect(path)}>
              <Code2 size={13} />
              <span>{shortName(path)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RepoXRayApp() {
  const [url, setUrl] = useState("");
  const [ref, setRef] = useState("");
  const [analysis, setAnalysis] = useState<ArchitectureAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState("");
  const [selectedFile, setSelectedFile] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [showExport, setShowExport] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(max-width: 740px)").matches) setSidebarOpen(false);
  }, []);

  const runAnalysis = useCallback(async (event: React.SyntheticEvent) => {
    event.preventDefault();
    if (!url.trim()) {
      setError("Enter a public GitHub repository URL to get started.");
      return;
    }
    setLoading(true);
    setError("");
    setAnalysis(null);
    try {
      const params = new URLSearchParams({ repo: url.trim() });
      if (ref.trim()) params.set("ref", ref.trim());
      const response = await fetch(`/api/analyze?${params.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Analysis failed.");
      setAnalysis(payload as ArchitectureAnalysis);
      setSelectedFile("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong while analyzing this repository.");
    } finally {
      setLoading(false);
    }
  }, [ref, url]);

  const filteredFiles = useMemo(() => (analysis?.files ?? []).filter((file) => {
    const matchesText = file.path.toLowerCase().includes(query.toLowerCase());
    const matchesLanguage = !languageFilter || file.language === languageFilter;
    return matchesText && matchesLanguage;
  }), [analysis, languageFilter, query]);
  const fileSet = useMemo(() => new Set(filteredFiles.map((file) => file.path)), [filteredFiles]);
  const graph = useMemo(() => {
    if (!analysis) return { nodes: [] as Node[], edges: [] as Edge[] };
    const files = filteredFiles;
    const fileMap = new Map(analysis.files.map((file) => [file.path, file]));
    const cycles = new Set(analysis.cycles.flat());
    const coupled = new Set(analysis.highlyCoupled);
    const columns = Math.max(1, Math.ceil(Math.sqrt(files.length * 1.5)));
    const nodes: Node[] = files.map((file, index) => ({
      id: file.path,
      type: "file",
      position: { x: (index % columns) * 285, y: Math.floor(index / columns) * 150 },
      data: {
        label: shortName(file.path),
        subtitle: file.path,
        color: languageColors[file.language] ?? languageColors.Other,
      },
      className: `${cycles.has(file.path) ? "cycle-node" : ""} ${coupled.has(file.path) ? "coupled-node" : ""}`.trim(),
      style: { background: "var(--node-bg)", color: "var(--text)", borderColor: languageColors[file.language] ?? languageColors.Other },
    }));
    const edges: Edge[] = [];
    for (const file of files) {
      for (const imported of file.dependencies) {
        const target = fileMap.get(imported);
        if (target && fileSet.has(target.path)) edges.push({
          id: `${file.path}->${target.path}`,
          source: file.path,
          target: target.path,
          animated: false,
          style: { stroke: "#45566b", strokeWidth: 1.4 },
        });
      }
    }
    return { nodes, edges };
  }, [analysis, fileSet, filteredFiles]);
  const folderTree = useMemo(() => buildFolderTree(filteredFiles), [filteredFiles]);

  return (
    <main className={`app-shell ${theme}`}>
      <header className="topbar">
        <a className="brand" href="#" aria-label="RepoXRay home">
          <span className="brand-mark"><Network size={20} strokeWidth={2.2} /></span>
          <span>repo<span className="brand-accent">xray</span></span>
          <span className="brand-beta">BETA</span>
        </a>
        <div className="topbar-center"><span className="live-dot" /> STATIC ANALYSIS <span className="top-separator">·</span> NO CODE EXECUTION</div>
        <div className="topbar-actions">
          <a className="github-link" href="https://github.com/ShivendraNova/RepoXRay" target="_blank" rel="noreferrer"><Github size={16} /><span>GitHub</span></a>
          <button className="icon-button theme-toggle" title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>

      <section className={`workspace ${analysis ? "has-analysis" : "welcome-state"}`}>
        {!analysis && !loading && (
          <div className="welcome">
            <div className="eyebrow"><span className="eyebrow-line" /> CODEBASE INTELLIGENCE <span className="eyebrow-line" /></div>
            <h1>See the shape<br />of your <span>codebase.</span></h1>
            <p className="welcome-copy">Turn any repository into a living architecture map.<br className="desktop-break" /> Understand what connects, where it starts, and what needs attention.</p>
            <form className="analyze-form welcome-form" onSubmit={runAnalysis}>
              <div className="url-input-wrap"><Github size={18} /><input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://github.com/owner/repository" aria-label="GitHub repository URL" /></div>
              <input className="ref-input" value={ref} onChange={(event) => setRef(event.target.value)} placeholder="Branch or commit (optional)" aria-label="Branch or commit ref" />
              <button className="analyze-button" disabled={loading}><span>Analyze repo</span><ArrowRight size={16} /></button>
            </form>
            {error && <div className="error-banner welcome-error"><AlertCircle size={16} />{error}</div>}
            <div className="welcome-footnote"><Zap size={14} /> Public repositories only <span>·</span> No sign-up required</div>
            <div className="feature-strip">
              <div><Network size={17} /><span>Dependency graph</span></div>
              <div><Layers3 size={17} /><span>Stack detection</span></div>
              <div><CircleHelp size={17} /><span>Cycle detection</span></div>
            </div>
          </div>
        )}

        {loading && (
          <div className="loading-view">
            <div className="loader-orbit"><div /><Network size={25} /></div>
            <h2>Tracing the connections</h2>
            <p>Reading public source files and mapping their imports.</p>
            <div className="loading-steps"><span className="step-active"><Check size={13} /> Fetching repository tree</span><span className="step-pulse"><LoaderCircle size={13} /> Analyzing dependencies</span><span>Building architecture map</span></div>
          </div>
        )}

        {analysis && (
          <div className="analysis-layout">
            <aside className={`explorer ${sidebarOpen ? "" : "explorer-collapsed"}`}>
              <div className="explorer-head"><div className="section-label"><PanelLeftOpen size={14} /> EXPLORER</div><button className="icon-button small-icon" onClick={() => setSidebarOpen(false)} title="Collapse explorer"><PanelLeftClose size={15} /></button></div>
              <div className="repo-card">
                <div className="repo-icon"><Github size={18} /></div>
                <div className="repo-copy"><a href={analysis.repository.htmlUrl} target="_blank" rel="noreferrer">{analysis.repository.fullName}</a><span>{analysis.repository.description || "No description provided"}</span></div>
                <div className="repo-stars"><Star size={13} />{analysis.repository.stars.toLocaleString()}</div>
              </div>
              <form className="compact-form" onSubmit={runAnalysis}>
                <input value={url} onChange={(event) => setUrl(event.target.value)} aria-label="GitHub repository URL" />
                <button aria-label="Analyze repository"><ArrowRight size={15} /></button>
              </form>
              <div className="ref-row"><GitBranch size={13} /><input value={ref || analysis.repository.ref} onChange={(event) => setRef(event.target.value)} aria-label="Branch or commit ref" /><button onClick={runAnalysis}>Explore</button></div>
              <div className="tree-search"><Search size={14} /><input placeholder="Find a file..." value={query} onChange={(event) => setQuery(event.target.value)} /><kbd>/</kbd></div>
              <div className="tree-content">
                {filteredFiles.length ? <Folder node={folderTree} selected={selectedFile} onSelect={setSelectedFile} /> : <div className="empty-files">No files match your search.</div>}
              </div>
              {analysis.repository.truncated && <div className="truncation-note"><AlertCircle size={13} /> Partial analysis: mapped {analysis.files.length} of {analysis.repository.fileCount} source files (large repositories are capped).</div>}
              <div className="explorer-bottom"><span><span className="tiny-status" /> {analysis.files.length} files mapped</span><button className="text-button" title="Analysis details"><CircleHelp size={14} /></button></div>
            </aside>

            <section className="canvas-column">
              <div className="canvas-toolbar">
                <button className="icon-button" onClick={() => setSidebarOpen(!sidebarOpen)} title={sidebarOpen ? "Collapse explorer" : "Open explorer"}>{sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}</button>
                <div className="breadcrumbs"><span>{analysis.repository.fullName}</span><ChevronRight size={13} /><span className="crumb-muted">{analysis.repository.ref}</span></div>
                <div className="toolbar-right">
                  <label className="filter-select"><Layers3 size={14} /><select value={languageFilter} onChange={(event) => setLanguageFilter(event.target.value)} aria-label="Filter by language"><option value="">All languages</option>{Object.keys(analysis.languages).sort().map((language) => <option key={language}>{language}</option>)}</select><ChevronDown size={13} /></label>
                  <button className="export-button" onClick={() => setShowExport(!showExport)}><ArrowDownToLine size={15} /><span>Export</span><ChevronDown size={13} /></button>
                  {showExport && <div className="export-menu">
                    <button onClick={() => { exportSvg(graph.nodes, graph.edges, analysis.repository.fullName); setShowExport(false); }}>Download SVG</button>
                    <button onClick={() => { exportPng(graph.nodes, graph.edges, analysis.repository.fullName); setShowExport(false); }}>Download PNG</button>
                    <button onClick={() => { exportJson(analysis); setShowExport(false); }}>Download JSON</button>
                  </div>}
                </div>
              </div>

              <div className="stats-row">
                <div className="stat-card"><span>FILES MAPPED</span><strong>{analysis.files.length}<small> / {analysis.repository.fileCount}</small></strong></div>
                <div className="stat-card"><span>LANGUAGES</span><strong>{Object.keys(analysis.languages).length}</strong></div>
                <div className="stat-card"><span>DEPENDENCIES</span><strong>{graph.edges.length}</strong></div>
                <div className={`stat-card ${analysis.cycles.length ? "stat-alert" : ""}`}><span>CIRCULAR DEPS</span><strong>{analysis.cycles.length}</strong></div>
                <div className="stat-card"><span>TECH STACK</span><strong className="framework-stat">{analysis.frameworks.slice(0, 2).join(", ") || "Not detected"}</strong></div>
              </div>

              {error && <div className="error-banner inline-error"><AlertCircle size={16} />{error}<button onClick={() => setError("")}><X size={14} /></button></div>}
              <div className="graph-wrap">
                <div className="graph-legend"><span><i className="legend-dot" /> Module</span><span><i className="legend-edge" /> Import</span><span><i className="legend-cycle" /> Cycle</span></div>
                <ReactFlowProvider>
                  {graph.nodes.length > 0 ? (
                    <ReactFlow
                      nodes={graph.nodes}
                      edges={graph.edges}
                      nodeTypes={nodeTypes}
                      fitView
                      minZoom={0.12}
                      maxZoom={2}
                      proOptions={{ hideAttribution: true }}
                      onNodeClick={(_, node) => setSelectedFile(node.id)}
                    >
                      <Background color="var(--grid-dot)" gap={24} size={1} />
                      <Controls showInteractive={false} />
                      <MiniMap nodeColor={(node) => String(node.data.color ?? "#4b9cf5")} maskColor="rgba(8, 12, 18, 0.72)" />
                    </ReactFlow>
                  ) : <div className="empty-graph"><Search size={21} /><span>No files match the current filters.</span></div>}
                </ReactFlowProvider>
              </div>
              <div className="canvas-footer">
                <span>{graph.nodes.length} nodes <span className="footer-dot">·</span> {graph.edges.length} connections</span>
                <span>Static import analysis <span className="footer-dot">·</span> <a href="https://docs.github.com/en/rest" target="_blank" rel="noreferrer">GitHub REST API</a></span>
              </div>
            </section>

            <aside className="inspector">
              <div className="inspector-head"><span className="section-label"><Boxes size={14} /> OVERVIEW</span><span className="branch-pill"><GitBranch size={12} />{analysis.repository.ref}</span></div>
              <div className="inspector-section"><div className="inspector-title">LANGUAGES <span>{Object.keys(analysis.languages).length}</span></div>
                <div className="language-list">{Object.entries(analysis.languages).sort((a, b) => b[1] - a[1]).map(([language, count]) => (
                  <button className="language-row" key={language} onClick={() => setLanguageFilter(languageFilter === language ? "" : language)}>
                    <span className="language-name"><i style={{ background: languageColors[language] ?? languageColors.Other }} />{language}</span><span>{count}<span className="language-arrow">→</span></span>
                  </button>
                ))}</div>
              </div>
              <div className="inspector-section"><div className="inspector-title">DETECTED STACK</div>
                {analysis.frameworks.length ? <div className="stack-tags">{analysis.frameworks.map((framework) => <span key={framework}>{framework}</span>)}</div> : <p className="muted-copy">No known frameworks detected in manifests.</p>}
              </div>
              <div className="inspector-section"><div className="inspector-title">ENTRY POINTS <span>{analysis.entryPoints.length}</span></div>
                {analysis.entryPoints.length ? <div className="entry-list">{analysis.entryPoints.slice(0, 6).map((entry) => <button key={entry} onClick={() => setSelectedFile(entry)}><ArrowRight size={12} />{entry}</button>)}</div> : <p className="muted-copy">No conventional entry points found.</p>}
              </div>
              <div className="inspector-section health-section"><div className="inspector-title">CODE HEALTH</div>
                <div className={`health-row ${analysis.cycles.length ? "health-warning" : ""}`}><span><i className={`health-dot ${analysis.cycles.length ? "warning" : ""}`} />Circular dependencies</span><strong>{analysis.cycles.length ? `${analysis.cycles.length} found` : "None found"}</strong></div>
                <div className={`health-row ${analysis.highlyCoupled.length ? "health-warning" : ""}`}><span><i className={`health-dot ${analysis.highlyCoupled.length ? "warning" : ""}`} />Highly coupled files</span><strong>{analysis.highlyCoupled.length}</strong></div>
                {analysis.unresolvedImports > 0 && <div className="health-row"><span><i className="health-dot warning" />Unresolved local imports</span><strong>{analysis.unresolvedImports}</strong></div>}
              </div>
              {selectedFile && <div className="selected-file-card"><div className="selected-file-head">SELECTED FILE <button onClick={() => setSelectedFile("")}><X size={13} /></button></div><code>{selectedFile}</code><span>{analysis.files.find((file) => file.path === selectedFile)?.language}</span></div>}
              <div className="analysis-stamp">Analyzed {new Date(analysis.repository.analyzedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
            </aside>
          </div>
        )}
      </section>
      <footer className="app-footer"><span>REPO<span className="brand-accent">XRAY</span> <span className="footer-muted">· Open source codebase intelligence</span></span><span><Command size={12} /> YOUR CODE STAYS YOURS — PUBLIC METADATA ONLY</span></footer>
    </main>
  );
}

export function RepoXRay() {
  return <ReactFlowProvider><RepoXRayApp /></ReactFlowProvider>;
}
