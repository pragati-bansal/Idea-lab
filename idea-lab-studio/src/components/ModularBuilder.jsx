import { useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Sparkles,
  Loader2,
  X,
  Copy,
  Trash2,
  Settings2,
  EyeOff,
  RotateCcw,
  Download,
  Upload,
  BookmarkPlus,
  Pencil,
  Minus,
  Check,
  Eraser,
  Target,
} from 'lucide-react';
import { CATS, KITS, ROLES, ROLE_TO_CAT, empathyReqs, matchPartToReqs } from '../data';
import { generateParts } from '../services/aiMentor';
import { sfx } from '../utils/sound';
import { sanitizeImportPayload } from '../utils/security';
import { SpotlightHandlers } from './Effects';

const inr = (v) => '₹' + v.toLocaleString('en-IN');
const card = 'rounded-2xl card-glass';

const emptyForm = {
  name: '',
  catLabel: CATS[0],
  customCat: '',
  cost: '',
  role: 'Sensor',
  io: '',
  desc: '',
  cx: 1,
};

export default function ModularBuilder({ s, set, catalog }) {
  const [tab, setTab] = useState('All');
  const [onlyMatches, setOnlyMatches] = useState(false);
  const [manage, setManage] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDefault, setEditingDefault] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // AI Part Generator state
  const [aiGoal, setAiGoal] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiItems, setAiItems] = useState([]);
  const [aiSource, setAiSource] = useState(null);
  const [aiError, setAiError] = useState('');

  // Team Templates state
  const [tplName, setTplName] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const fileRef = useRef(null);
  const spot = SpotlightHandlers();

  const qtyMap = s.partQty || {};
  const customParts = s.customParts || [];
  const catalogEdits = s.catalogEdits || {};
  const templates = s.savedTemplates || [];

  const getCatLabel = (p) => p.catLabel || CATS[p.cat] || 'Custom';

  // Category tabs dynamically include any user-created category tags
  const tabList = useMemo(() => {
    const extra = Array.from(
      new Set(catalog.visible.map((p) => p.catLabel).filter((l) => l && !CATS.includes(l)))
    );
    return ['All', ...CATS, ...extra];
  }, [catalog.visible]);

  const step3Reqs = useMemo(() => empathyReqs(s.picks || [], s.priorityTag || null), [s.picks, s.priorityTag]);

  const displayed = useMemo(() => {
    const pool = manage ? catalog.all : catalog.visible;
    const byTab = tab === 'All' ? pool : pool.filter((p) => getCatLabel(p) === tab);
    if (!onlyMatches || !step3Reqs.length) return byTab;
    return byTab.filter((p) => matchPartToReqs(p, s.picks).length > 0);
  }, [manage, catalog, tab, onlyMatches, step3Reqs, s.picks]);

  const matchCount = useMemo(() => {
    if (!step3Reqs.length) return 0;
    return catalog.visible.filter((p) => matchPartToReqs(p, s.picks).length > 0).length;
  }, [catalog.visible, step3Reqs, s.picks]);

  const hiddenDefaults = catalog.all.filter((p) => !p.custom && p.hidden);

  const togglePart = (id) => {
    sfx.snap(s.sound);
    const has = s.parts.includes(id);
    if (has) {
      const nextQty = { ...qtyMap };
      delete nextQty[id];
      set({ parts: s.parts.filter((x) => x !== id), partQty: nextQty });
    } else {
      set({ parts: [...s.parts, id], partQty: { ...qtyMap, [id]: 1 } });
    }
  };

  const changeQty = (id, delta) => {
    sfx.click(s.sound);
    const next = Math.max(0, (qtyMap[id] || 1) + delta);
    if (next <= 0) {
      const nextQty = { ...qtyMap };
      delete nextQty[id];
      set({ parts: s.parts.filter((x) => x !== id), partQty: nextQty });
    } else {
      set({ partQty: { ...qtyMap, [id]: next } });
    }
  };

  const duplicatePart = (p) => {
    sfx.pop(s.sound);
    const newId = 'cust_' + Date.now() + '_' + Math.floor(Math.random() * 100);
    const copy = {
      id: newId,
      name: `${p.name} (Copy)`,
      cat: p.cat,
      catLabel: getCatLabel(p),
      cost: p.cost,
      role: p.role || 'Sensor',
      cx: p.cx || 1,
      io: p.io || '',
      desc: p.desc || '',
      custom: true,
    };
    set({
      customParts: [...customParts, copy],
      parts: [...s.parts, newId],
      partQty: { ...qtyMap, [newId]: 1 },
    });
  };

  const deleteCustomPart = (id) => {
    sfx.click(s.sound);
    const nextQty = { ...qtyMap };
    delete nextQty[id];
    set({
      customParts: customParts.filter((p) => p.id !== id),
      parts: s.parts.filter((x) => x !== id),
      partQty: nextQty,
    });
  };

  const toggleHideDefault = (p) => {
    sfx.click(s.sound);
    const cur = catalogEdits[p.id] || {};
    const nextHidden = !cur.hidden;
    set({
      catalogEdits: { ...catalogEdits, [p.id]: { ...cur, hidden: nextHidden } },
      parts: nextHidden ? s.parts.filter((x) => x !== p.id) : s.parts,
    });
  };

  const openNewModal = () => {
    sfx.click(s.sound);
    setEditingDefault(null);
    setForm(emptyForm);
    setAiItems([]);
    setModalOpen(true);
  };

  const openEditModal = (p) => {
    sfx.click(s.sound);
    setEditingDefault(p);
    setForm({
      name: p.name,
      catLabel: CATS.includes(getCatLabel(p)) ? getCatLabel(p) : '__custom__',
      customCat: CATS.includes(getCatLabel(p)) ? '' : getCatLabel(p),
      cost: String(p.cost),
      role: p.role || 'Sensor',
      io: p.io || '',
      desc: p.desc || '',
      cx: p.cx || 1,
    });
    setModalOpen(true);
  };

  const submitForm = (e) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    if (!cleanName) return;
    const finalCatLabel = form.catLabel === '__custom__' ? (form.customCat.trim() || 'Custom') : form.catLabel;
    const catIdx = CATS.includes(finalCatLabel) ? CATS.indexOf(finalCatLabel) : (ROLE_TO_CAT[form.role] ?? 0);
    const costNum = Math.max(0, Math.round(Number(form.cost) || 0));

    if (editingDefault) {
      if (editingDefault.custom) {
        set({
          customParts: customParts.map((p) =>
            p.id === editingDefault.id
              ? { ...p, name: cleanName, cat: catIdx, catLabel: finalCatLabel, cost: costNum, role: form.role, io: form.io.trim(), desc: form.desc.trim(), cx: Number(form.cx) || 1 }
              : p
          ),
        });
      } else {
        set({
          catalogEdits: {
            ...catalogEdits,
            [editingDefault.id]: {
              ...(catalogEdits[editingDefault.id] || {}),
              name: cleanName,
              cat: catIdx,
              catLabel: finalCatLabel,
              cost: costNum,
              role: form.role,
              io: form.io.trim(),
              desc: form.desc.trim(),
              cx: Number(form.cx) || 1,
            },
          },
        });
      }
      sfx.snap(s.sound);
    } else {
      const id = 'cust_' + Date.now();
      const part = {
        id,
        name: cleanName,
        cat: catIdx,
        catLabel: finalCatLabel,
        cost: costNum,
        role: form.role,
        io: form.io.trim(),
        desc: form.desc.trim() || `${form.role} component added to your custom build.`,
        cx: Number(form.cx) || 1,
        custom: true,
      };
      set({
        customParts: [...customParts, part],
        parts: [...s.parts, id],
        partQty: { ...qtyMap, [id]: 1 },
      });
      sfx.chime(s.sound);
    }
    setModalOpen(false);
    setEditingDefault(null);
    setForm(emptyForm);
  };

  const runAiGen = async () => {
    if (!aiGoal.trim()) return;
    sfx.pop(s.sound);
    setAiBusy(true);
    setAiError('');
    const res = await generateParts(aiGoal, catalog.all.map((p) => p.name));
    setAiItems(res.parts || []);
    setAiSource(res.source);
    if (res.error) setAiError(res.error);
    setAiBusy(false);
  };

  const injectAiPart = (p) => {
    const id = 'cust_' + Date.now() + '_' + Math.floor(Math.random() * 999);
    const part = {
      id,
      name: p.name,
      cat: p.cat ?? (ROLE_TO_CAT[p.role] ?? 0),
      catLabel: CATS[p.cat] || 'Custom',
      cost: Math.max(0, Math.round(Number(p.cost) || 0)),
      role: p.role || 'Sensor',
      cx: p.cx || 1,
      io: p.io || '',
      desc: p.desc || '',
      custom: true,
    };
    sfx.snap(s.sound);
    set({
      customParts: [...customParts, part],
      parts: [...s.parts, id],
      partQty: { ...qtyMap, [id]: 1 },
    });
    setAiItems((items) => items.filter((it) => it.name !== p.name));
  };

  const applyKit = (kit) => {
    sfx.pop(s.sound);
    const nextQty = {};
    kit.parts.forEach((id) => {
      if (catalog.map[id]) nextQty[id] = 1;
    });
    set({ parts: kit.parts.filter((id) => catalog.map[id]), partQty: nextQty });
  };

  const saveTeamTemplate = () => {
    const name = tplName.trim();
    if (!name) return;
    sfx.chime(s.sound);
    const tpl = {
      id: 'tpl_' + Date.now(),
      name,
      parts: s.parts,
      partQty: qtyMap,
      customParts,
    };
    set({ savedTemplates: [tpl, ...templates].slice(0, 8) });
    setTplName('');
  };

  const loadTemplate = (tpl) => {
    sfx.pop(s.sound);
    const existingIds = new Set(customParts.map((p) => p.id));
    const mergedCustoms = [...customParts, ...(tpl.customParts || []).filter((p) => !existingIds.has(p.id))];
    set({ customParts: mergedCustoms, parts: tpl.parts || [], partQty: tpl.partQty || {} });
  };

  const exportJson = () => {
    sfx.click(s.sound);
    const payload = {
      version: 1,
      project: s.title || s.sub || 'IDEA Lab Build',
      parts: s.parts,
      partQty: qtyMap,
      customParts,
      catalogEdits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(s.title || s.sub || 'idea-lab-bom').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isJsonName = file.name.toLowerCase().endsWith('.json');
    const isJsonMime = !file.type || file.type === 'application/json' || file.type === 'text/json';
    if (!isJsonName || !isJsonMime) {
      setImportMsg('Only .json build files are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > 256 * 1024) {
      setImportMsg('File too large (max 256 KB).');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        const clean = sanitizeImportPayload(raw);
        if (clean.error) {
          setImportMsg(clean.error);
          return;
        }
        set({
          customParts: clean.customParts ?? customParts,
          parts: clean.parts ?? s.parts,
          partQty: clean.partQty ?? qtyMap,
          catalogEdits: clean.catalogEdits ?? catalogEdits,
        });
        sfx.chime(s.sound);
        setImportMsg(`Imported "${clean.project || 'build'}"!`);
        setTimeout(() => setImportMsg(''), 3000);
      } catch {
        setImportMsg('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header + primary actions */}
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl leading-[1.12] md:text-[42px]">Modular Component Sandbox</h1>
          <p className="mt-2 text-[15px] text-mut">
            Start from any domain kit, go completely blank, or invent custom parts with AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openNewModal}
            className="sheen-btn flex items-center gap-2 rounded-full bg-acc px-5 py-2.5 text-sm font-medium text-ink shadow-[0_8px_24px_rgba(245,158,11,0.25)] transition hover:brightness-110"
          >
            <Plus size={16} />
            Add Custom Component
          </button>

          <button
            onClick={() => {
              sfx.click(s.sound);
              setManage((m) => !m);
            }}
            className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-xs font-medium transition ${
              manage ? 'border-acc bg-acc/15 text-acc' : 'border-white/10 text-mut hover:border-white/25 hover:text-tx'
            }`}
          >
            <Settings2 size={14} />
            {manage ? 'Done' : 'Manage'}
          </button>
        </div>
      </div>

      {/* Domain Kits + Blank Canvas Mode */}
      <div className="no-scrollbar mb-6 flex items-center gap-2 overflow-x-auto pb-1">
        <span className="shrink-0 pr-1 text-[11px] uppercase tracking-wider text-mut/70">Kits:</span>
        {KITS.map((kit) => (
          <button
            key={kit.id}
            onClick={() => applyKit(kit)}
            title={kit.desc}
            className="whitespace-nowrap rounded-full border border-acc/25 bg-acc/[0.06] px-3.5 py-1.5 text-xs font-medium text-acc transition hover:bg-acc/15"
          >
            {kit.name}
          </button>
        ))}
        <button
          onClick={() => {
            sfx.click(s.sound);
            set({ parts: [], partQty: {} });
          }}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-mut transition hover:border-white/25 hover:text-tx"
        >
          <Eraser size={12} />
          Blank Canvas
        </button>
      </div>

      {/* Subtle Faculty / Builder Extensibility Drawer (only when Manage is ON) */}
      <AnimatePresence>
        {manage && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-7 overflow-hidden"
          >
            <div className={`${card} space-y-4 border-acc/25 p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-acc">Manage Catalog & Team Templates</div>
                  <p className="text-xs text-mut">
                    Edit/hide defaults below without touching code, save reusable templates, or share JSON builds.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={exportJson}
                    className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-tx hover:border-acc/50"
                  >
                    <Download size={13} />
                    Export JSON
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-tx hover:border-acc/50"
                  >
                    <Upload size={13} />
                    Import JSON
                  </button>
                  <input ref={fileRef} type="file" accept=".json,application/json" onChange={importJson} className="hidden" />
                </div>
              </div>

              {importMsg && <div className="text-xs text-emerald-300">{importMsg}</div>}

              {/* Save Team Template */}
              <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
                <input
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Save current build as template (e.g. Agri Drone v1)..."
                  className="min-w-[240px] flex-1 rounded-full border border-white/10 bg-ink/70 px-4 py-1.5 text-xs outline-none focus:border-acc/50"
                />
                <button
                  disabled={!tplName.trim() || !s.parts.length}
                  onClick={saveTeamTemplate}
                  className="flex items-center gap-1.5 rounded-full bg-acc px-3.5 py-1.5 text-xs font-medium text-ink disabled:opacity-35"
                >
                  <BookmarkPlus size={13} />
                  Save Template
                </button>
              </div>

              {templates.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {templates.map((tpl) => (
                    <div key={tpl.id} className="flex items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.03] px-3 py-1 text-xs">
                      <button onClick={() => loadTemplate(tpl)} className="text-tx hover:text-acc">
                        {tpl.name}
                      </button>
                      <button
                        onClick={() => set({ savedTemplates: templates.filter((x) => x.id !== tpl.id) })}
                        className="ml-1 text-mut hover:text-red-300"
                        title="Delete template"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {hiddenDefaults.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3 text-xs">
                  <span className="text-mut">Hidden defaults:</span>
                  {hiddenDefaults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => toggleHideDefault(p)}
                      className="flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-0.5 text-mut hover:text-tx"
                    >
                      <RotateCcw size={10} />
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Step 3 Empathy Matches Banner */}
      {step3Reqs.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-acc/25 bg-acc/[0.05] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-tx/90">
            <Target size={14} className="shrink-0 text-acc" />
            <span className="font-medium text-acc">From Step 3:</span>
            {step3Reqs.map((r) => (
              <span
                key={r.tag}
                title={r.why}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                  r.isCore ? 'border-acc/40 bg-acc/10 text-acc' : 'border-white/10 bg-ink/50 text-tx/85'
                }`}
              >
                {r.isCore ? '★ ' : ''}{r.short}
              </span>
            ))}
            <span className="text-[11px] text-mut">· {matchCount} parts highlighted</span>
            {s.empathyProfile?.groundHack?.title && (
              <span
                title={s.empathyProfile.groundHack.desc}
                className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-medium text-amber-200"
              >
                Hack: {s.empathyProfile.groundHack.title}
              </span>
            )}
          </div>
          <button
            onClick={() => {
              sfx.click(s.sound);
              setOnlyMatches((v) => !v);
            }}
            className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
              onlyMatches
                ? 'border-acc bg-acc text-ink'
                : 'border-acc/35 text-acc hover:bg-acc/10'
            }`}
          >
            {onlyMatches ? 'Showing matches ✓' : 'Filter Step 3 matches'}
          </button>
        </div>
      )}

      {/* Category filter tabs */}
      <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
        {tabList.map((label) => {
          const active = tab === label;
          return (
            <button
              key={label}
              onClick={() => {
                sfx.click(s.sound);
                setTab(label);
              }}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm transition ${
                active ? 'bg-tx font-medium text-ink' : 'border border-white/[0.08] text-mut hover:text-tx'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Spacious Part Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {displayed.map((p) => {
          const on = s.parts.includes(p.id);
          const qty = qtyMap[p.id] || 1;
          const reqMatches = step3Reqs.length ? matchPartToReqs(p, s.picks) : [];
          return (
            <motion.div
              layout
              key={p.id}
              {...spot}
              onClick={() => !manage && togglePart(p.id)}
              whileHover={{ y: -2 }}
              className={`spotlight-card group flex flex-col rounded-2xl border p-5 text-left transition ${
                manage ? 'cursor-default' : 'cursor-pointer'
              } ${
                p.hidden
                  ? 'border-white/[0.05] bg-ink/40 opacity-50'
                  : on
                  ? 'border-acc bg-acc/[0.09]'
                  : reqMatches.length
                  ? 'border-acc/30 bg-surf/85 hover:border-acc/60'
                  : 'border-white/[0.08] bg-surf/80 hover:border-white/25'
              }`}
            >
              {reqMatches.length > 0 && (
                <div
                  title={reqMatches.map((r) => `${r.tag}: ${r.need}`).join(' • ')}
                  className="mb-2.5 inline-flex w-fit items-center gap-1.5 rounded-full border border-acc/35 bg-acc/[0.1] px-2.5 py-0.5 text-[10px] font-medium text-acc"
                >
                  <Target size={10} className="shrink-0" />
                  <span>Matches your Step 3 need</span>
                  <span className="opacity-70">· {reqMatches.map((r) => r.short).slice(0, 2).join(', ')}</span>
                </div>
              )}

              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium leading-snug">{p.name}</span>
                    {p.custom && (
                      <span className="rounded-full bg-acc/20 px-2 py-0.5 text-[10px] font-medium text-acc">Custom</span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-mut/80">
                    <span className="rounded-md border border-white/[0.08] px-1.5 py-0.5">{p.role || 'Sensor'}</span>
                    {p.io && <span className="truncate max-w-[140px]">{p.io}</span>}
                  </div>
                </div>
                <span className="tabular-nums shrink-0 text-sm font-medium text-acc">
                  {p.cost ? inr(p.cost) : 'Free'}
                </span>
              </div>

              <p className="mt-3 flex-1 text-sm leading-relaxed text-mut">{p.desc}</p>

              {/* Bottom row: qty / duplicate / manage controls */}
              <div
                className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3"
                onClick={(e) => e.stopPropagation()}
              >
                {manage ? (
                  <div className="flex w-full items-center justify-between text-xs">
                    <button
                      onClick={() => openEditModal(p)}
                      className="flex items-center gap-1 text-tx/80 hover:text-acc"
                    >
                      <Pencil size={12} />
                      Edit
                    </button>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => duplicatePart(p)}
                        className="flex items-center gap-1 text-mut hover:text-tx"
                      >
                        <Copy size={12} />
                        Duplicate
                      </button>
                      {p.custom ? (
                        <button
                          onClick={() => deleteCustomPart(p.id)}
                          className="flex items-center gap-1 text-red-300 hover:text-red-200"
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      ) : (
                        <button
                          onClick={() => toggleHideDefault(p)}
                          className="flex items-center gap-1 text-mut hover:text-tx"
                        >
                          <EyeOff size={12} />
                          {p.hidden ? 'Restore' : 'Hide'}
                        </button>
                      )}
                    </div>
                  </div>
                ) : on ? (
                  <>
                    <div className="flex items-center gap-1 rounded-full border border-acc/35 bg-ink/60 p-0.5">
                      <button
                        onClick={() => changeQty(p.id, -1)}
                        className="grid h-6 w-6 place-items-center rounded-full text-tx hover:bg-white/10"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="tabular-nums min-w-[26px] text-center text-xs font-medium text-acc">
                        ×{qty}
                      </span>
                      <button
                        onClick={() => changeQty(p.id, 1)}
                        className="grid h-6 w-6 place-items-center rounded-full text-tx hover:bg-white/10"
                        aria-label="Increase quantity"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => duplicatePart(p)}
                        title="Duplicate as custom variant"
                        className="rounded-lg p-1 text-mut hover:bg-white/10 hover:text-tx"
                      >
                        <Copy size={13} />
                      </button>
                      {p.custom && (
                        <button
                          onClick={() => deleteCustomPart(p.id)}
                          title="Delete custom part"
                          className="rounded-lg p-1 text-red-300/80 hover:bg-red-500/15 hover:text-red-200"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <button
                    onClick={() => togglePart(p.id)}
                    className="flex w-full items-center justify-between text-xs text-mut/70 transition group-hover:text-acc"
                  >
                    <span>{getCatLabel(p).split(' ')[0]}</span>
                    <span className="flex items-center gap-1 font-medium">
                      <Plus size={13} />
                      Add
                    </span>
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* "+ Add Custom Component" Modal with AI Part Generator */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/[0.12] bg-[#141418] p-6 shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-2xl">
                    {editingDefault ? 'Edit Component' : 'Add Custom Component'}
                  </h2>
                  <p className="text-xs text-mut">
                    {editingDefault ? 'Changes apply instantly across your build.' : 'Create anything from scratch or ask AI to propose tailored parts.'}
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-white/10 p-1.5 text-mut hover:text-tx"
                >
                  <X size={16} />
                </button>
              </div>

              {/* AI Part Generator (only in create mode) */}
              {!editingDefault && (
                <div className="mb-6 rounded-2xl border border-acc/25 bg-acc/[0.05] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-acc">
                      <Sparkles size={13} />
                      AI Part Generator
                    </span>
                    {aiSource === 'gemini' && (
                      <span className="text-[10px] text-emerald-300">
                        Gemini Live
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={aiGoal}
                      onChange={(e) => setAiGoal(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && runAiGen()}
                      placeholder='e.g. "low-cost fabric defect scanner" or "campus queue system"'
                      className="flex-1 rounded-xl border border-white/10 bg-ink/80 px-3.5 py-2 text-sm outline-none focus:border-acc/60"
                    />
                    <button
                      disabled={aiBusy || !aiGoal.trim()}
                      onClick={runAiGen}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-acc px-4 py-2 text-xs font-medium text-ink disabled:opacity-40"
                    >
                      {aiBusy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={13} />}
                      Suggest
                    </button>
                  </div>

                  {aiError && (
                    <div className="mt-2.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                      {aiError}
                    </div>
                  )}

                  {aiItems.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {aiItems.map((it) => (
                        <div
                          key={it.name}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-ink/60 p-3 text-xs"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 font-medium text-tx">
                              <span>{it.name}</span>
                              <span className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-mut">{it.role}</span>
                              <span className="tabular-nums text-acc">{it.cost ? inr(it.cost) : 'Free'}</span>
                            </div>
                            <div className="mt-0.5 text-mut">{it.desc}</div>
                          </div>
                          <button
                            onClick={() => injectAiPart(it)}
                            className="shrink-0 rounded-full bg-acc/15 px-3 py-1.5 font-medium text-acc hover:bg-acc hover:text-ink"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Manual Component Form */}
              <form onSubmit={submitForm} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-mut">Component Name *</label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. Load cell 5kg"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-ink/70 px-3.5 py-2 text-sm outline-none focus:border-acc/60"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-mut">Estimated Cost (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={form.cost}
                      onChange={(e) => setForm({ ...form, cost: e.target.value })}
                      placeholder="250"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-ink/70 px-3.5 py-2 text-sm outline-none focus:border-acc/60"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-mut">Role Type</label>
                    <select
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-white/10 bg-ink/90 px-3.5 py-2 text-sm outline-none focus:border-acc/60"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-mut">Category</label>
                    <select
                      value={form.catLabel}
                      onChange={(e) => setForm({ ...form, catLabel: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-white/10 bg-ink/90 px-3.5 py-2 text-sm outline-none focus:border-acc/60"
                    >
                      {CATS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="__custom__">+ Custom category tag</option>
                    </select>
                  </div>
                </div>

                {form.catLabel === '__custom__' && (
                  <input
                    value={form.customCat}
                    onChange={(e) => setForm({ ...form, customCat: e.target.value })}
                    placeholder="Enter custom tag (e.g. Textiles, Optics, Ops)"
                    className="w-full rounded-xl border border-acc/40 bg-ink/70 px-3.5 py-2 text-sm outline-none"
                  />
                )}

                <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-mut">Power / IO Notes</label>
                    <input
                      value={form.io}
                      onChange={(e) => setForm({ ...form, io: e.target.value })}
                      placeholder="e.g. 5V DC · I2C / HX711"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-ink/70 px-3.5 py-2 text-sm outline-none focus:border-acc/60"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase tracking-wider text-mut">Complexity</label>
                    <select
                      value={form.cx}
                      onChange={(e) => setForm({ ...form, cx: Number(e.target.value) })}
                      className="mt-1 w-full rounded-xl border border-white/10 bg-ink/90 px-3.5 py-2 text-sm outline-none"
                    >
                      <option value={1}>Easy (1)</option>
                      <option value={2}>Med (2)</option>
                      <option value={3}>Hard (3)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] uppercase tracking-wider text-mut">1-Line Description</label>
                  <input
                    value={form.desc}
                    onChange={(e) => setForm({ ...form, desc: e.target.value })}
                    placeholder="What role does this play in your prototype?"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-ink/70 px-3.5 py-2 text-sm outline-none focus:border-acc/60"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-full border border-white/15 px-5 py-2 text-sm text-mut hover:text-tx"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-full bg-acc px-5 py-2 text-sm font-medium text-ink hover:brightness-110"
                  >
                    <Check size={15} />
                    {editingDefault ? 'Save Changes' : 'Add to Build'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
