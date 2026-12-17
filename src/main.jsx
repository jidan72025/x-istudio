import { useEffect, useMemo, useRef, useState } from 'react';
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  CloudUpload,
  Bookmark,
  Captions,
  Check,
  ChevronLeft,
  Clock3,
  Clapperboard,
  Copy,
  Cpu,
  Flag,
  Flame,
  Gamepad2,
  Laugh,
  Music2,
  Trophy,
  Tags,
  Type,
  Tv2,
  Compass,
  ExternalLink,
  FileVideo,
  Download,
  Edit3,
  Image as ImageIcon,
  LoaderCircle,
  LogIn,
  LogOut,
  Maximize2,
  Eye,
  Menu,
  MoreHorizontal,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Rocket,
  Save,
  Search,
  Settings,
  Settings2,
  Share2,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Upload,
  UserRound,
  X,
  Volume2,
  VolumeX,
} from 'lucide-react';
import './styles.css';
import { supabase, supabaseConfigured, mirrorSessionCookie } from './supabase-client.js';

const image = (id, width = 1100) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=86`;
const EXISTING_LOGO_URL = 'https://i.ibb.co.com/svPt8d3B/Gemini-Generated-Image-f86cyif86cyif86c.jpg';

const DEFAULT_SETTINGS = {
  siteName: 'X iSTUDIO',
  topline: 'X iSTUDIO / EDITION 04',
  topNote: 'Made for curious minds',
  browseLabel: 'Browse the feeling',
  gridEyebrow: 'A little signal in the noise',
  gridTitle: 'Worth pressing play',
  collectionEyebrow: 'A collection by X iSTUDIO editors',
  collectionTitle: 'Small films.\\nBig afterthoughts.',
  collectionBody: 'Seven short pieces for when you want to feel somewhere else for a while. Press play, make a cup of something warm, and let the algorithm take the evening off.',
  creatorEyebrow: 'Follow the thread',
  creatorTitle: 'Creators worth\\nkeeping up with.',
  newsletterTitle: 'Good things to watch,\\nonce a week.',
  newsletterBody: 'A low-volume letter from the editors. New films, overlooked ideas, and no filler.',
  footerTagline: 'Films for the in-between moments.',
  logoUrl: EXISTING_LOGO_URL,
  categories: JSON.stringify(['Music', 'Gaming', 'Comedy', 'Sports', 'Technology', 'Movie', 'Anime']),
};

const DEFAULT_CATEGORIES = ['Music', 'Gaming', 'Comedy', 'Sports', 'Technology', 'Movie', 'Anime'];

function parseCategories(value) {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    const cleaned = Array.isArray(parsed) ? parsed.map((item) => String(item).trim()).filter(Boolean) : [];
    const unique = [...new Set(cleaned)].slice(0, 24);
    return unique.length ? unique : DEFAULT_CATEGORIES;
  } catch { return DEFAULT_CATEGORIES; }
}

const fallbackVideos = [
  { id: 'sample-1', title: 'The Long Way Home', creator: 'Micaela Cho', category: 'Travel', format: 'Film', duration: '08:42', views: '18.4k', likes: '2.1k', image: image('photo-1500534623283-312aade485b7', 1800), description: 'A quiet portrait of three strangers who choose the slower route through the Italian Dolomites, finding small rituals and larger questions along the way.', tags: ['Human stories', 'Slow travel', '4K'] },
  { id: 'sample-2', title: 'Concrete / Soft Light', creator: 'Noma Objects', category: 'Design', format: 'Short', duration: '04:18', views: '9.8k', likes: '1.4k', image: image('photo-1518005020951-eccb494ad742', 900), description: 'Inside a small Copenhagen studio where raw materials, natural light, and patient hands turn everyday objects into quiet companions.', tags: ['Studio', 'Objects', 'Process'] },
  { id: 'sample-3', title: 'Night Shift Radio', creator: 'Luna Nwosu', category: 'Music', format: 'Session', duration: '12:05', views: '24.7k', likes: '3.6k', image: image('photo-1493225457124-a3eb161ffa5f', 900), description: 'Luna Nwosu brings a warm, late-night set to an empty community radio booth in South London.', tags: ['Live', 'Soul', 'London'] },
  { id: 'sample-4', title: 'How Cities Remember', creator: 'Civic Memory', category: 'Documentary', format: 'Series', duration: '16:30', views: '12.3k', likes: '1.9k', image: image('photo-1494526585095-c41746248156', 900), description: 'A visual essay on the marks, maps, and public rituals that keep a city’s past visible in the present.', tags: ['Culture', 'Architecture', 'History'] },
  { id: 'sample-5', title: 'Between the Pines', creator: 'Sora Kline', category: 'Short Films', format: 'Film', duration: '06:55', views: '7.2k', likes: '846', image: image('photo-1448375240586-882707db888b', 900), description: 'An atmospheric walk through the northern woods, told entirely with natural sound and patient frames.', tags: ['Nature', 'Atmospheric', 'No dialogue'] },
  { id: 'sample-6', title: 'A Table for Everyone', creator: 'The Common Table', category: 'Documentary', format: 'Story', duration: '09:27', views: '15.1k', likes: '2.6k', image: image('photo-1547592180-85f173990554', 900), description: 'One long table, five family recipes, and the idea that a meal can be a form of public space.', tags: ['Food', 'Community', 'People'] },
  { id: 'sample-7', title: 'The Color of 6PM', creator: 'Mara Bell', category: 'Design', format: 'Short', duration: '03:10', views: '4.9k', likes: '712', image: image('photo-1519608487953-e999c86e7455', 900), description: 'Every day for a month, Mara Bell documented the five minutes when a neighborhood turns gold.', tags: ['Color', 'Light', 'Study'] },
  { id: 'sample-8', title: 'The Makers of Tomorrow', creator: 'X iSTUDIO Originals', category: DEFAULT_CATEGORIES[0], format: 'Portraits', duration: '11:16', views: '31.8k', likes: '4.2k', image: image('photo-1529156069898-49953e39b3ac', 900), description: 'Four young builders are shaping a more tactile, more thoughtful future — one experiment at a time.', tags: ['People', 'Ideas', 'Original'] },
];

const creators = [
  { name: 'Micaela Cho', role: 'Filmmaker / Mountain person', count: '12 films', image: image('photo-1531123897727-8f129e1688ce', 240) },
  { name: 'Luna Nwosu', role: 'Musician & late-night host', count: '8 sessions', image: image('photo-1506794778202-cad84cf45f1d', 240) },
  { name: 'Noma Objects', role: 'Design studio, Copenhagen', count: '6 stories', image: image('photo-1494790108377-be9c29b29330', 240) },
];

const categoryIcons = { All: Clapperboard, Music: Music2, Gaming: Gamepad2, Comedy: Laugh, Sports: Trophy, Technology: Cpu, Movie: Tv2, Anime: Sparkles };
const editorFields = [
  ['siteName', 'Brand name', 'The wordmark shown across the site'],
  ['topline', 'Topline', 'Small edition label above the header'],
  ['topNote', 'Top note', 'Small message on the right of the topline'],
  ['browseLabel', 'Browse label', 'Label beside the category pills'],
  ['gridEyebrow', 'Grid eyebrow', 'Small label above the video library heading'],
  ['gridTitle', 'Grid title', 'Heading above the video library'],
  ['collectionEyebrow', 'Collection eyebrow', 'Small label above the collection story'],
  ['collectionTitle', 'Collection title', 'Use \\n to create a new line'],
  ['collectionBody', 'Collection body', 'Description inside the collection feature'],
  ['creatorEyebrow', 'Creator eyebrow', 'Small label above the creator section'],
  ['creatorTitle', 'Creator title', 'Use \\n to create a new line'],
  ['newsletterTitle', 'Newsletter title', 'Use \\n to create a new line'],
  ['newsletterBody', 'Newsletter body', 'Description beside the signup form'],
  ['footerTagline', 'Footer tagline', 'Small sentence in the footer'],
];

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || payload.message || `Request failed (${response.status})`);
  return payload;
}

function uploadMimeType(file, kind) {
  const extension = String(file.name || '').split('.').pop()?.toLowerCase();
  const knownType = kind === 'thumbnail' || kind === 'logo' ? ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' })[extension] : ({ mp4: 'video/mp4', webm: 'video/webm', ogg: 'video/ogg', mov: 'video/quicktime', avi: 'video/x-msvideo', mkv: 'video/x-matroska' })[extension];
  return knownType || file.type || 'application/octet-stream';
}

function assetUrl(video) {
  return video.thumbnailUrl || video.image;
}

function titleLines(value) {
  return String(value || '').split('\\n');
}

function Brand({ settings, compact = false }) {
  return <span className={`brand ${compact ? 'brand-compact' : ''}`}>
    <img className="brand-logo" src={settings.logoUrl || EXISTING_LOGO_URL} alt="" />
    <span>{settings.siteName || 'X iSTUDIO'}</span>
  </span>;
}

function App() {
  const uploadApp = window.location.pathname === '/admin/upload' || window.location.pathname === '/upload-app';
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    document.title = 'Xxix';
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) manifest.href = uploadApp ? '/admin-upload-manifest.webmanifest' : '/manifest.webmanifest';
  }, [uploadApp]);
  if (uploadApp) return <ErrorBoundary><AdminDashboard uploadOnly /></ErrorBoundary>;
  if (window.location.pathname.startsWith('/admin')) return <ErrorBoundary><AdminDashboard /></ErrorBoundary>;
  return <ErrorBoundary><PublicApp /></ErrorBoundary>;
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return <div className="admin-gate">
        <div className="admin-gate-icon"><AlertCircle size={25} /></div>
        <p className="overline">Something went wrong</p>
        <h1>This screen could not load.</h1>
        <p>{String(this.state.error?.message || this.state.error)}</p>
        <button type="button" className="button button-dark" onClick={() => window.location.reload()}>Reload the page</button>
        <a className="text-button" href="/">Back to the public site <ArrowUpRight size={15} /></a>
      </div>;
    }
    return this.props.children;
  }
}

function PublicApp() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState(() => { try { return parseCategories(localStorage.getItem('xistudio:categories')) || DEFAULT_CATEGORIES; } catch { return DEFAULT_CATEGORIES; } });
  const [uploadedVideos, setUploadedVideos] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [selectedCreator, setSelectedCreator] = useState(null);
  const [saved, setSaved] = useState(() => readStorage('xistudio:saved-videos', []));
  const [videoStats, setVideoStats] = useState(() => readStorage('xistudio:video-stats', {}));
  const [reactions, setReactions] = useState(() => readStorage('xistudio:video-reactions', {}));
  const [activeTab, setActiveTab] = useState('discover');
  const [searchFocused, setSearchFocused] = useState(false);
  const [toast, setToast] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const searchInputRef = useRef(null);

  useEffect(() => {
    Promise.all([api('/api/settings'), api('/api/videos')]).then(([nextSettings, nextVideos]) => {
      const nextCategories = parseCategories(nextSettings.categories);
      const mergedCategories = nextCategories.length ? nextCategories : DEFAULT_CATEGORIES;
      setSettings((current) => ({ ...current, ...nextSettings, siteName: nextSettings.siteName || current.siteName, logoUrl: nextSettings.logoUrl || current.logoUrl || EXISTING_LOGO_URL }));
      setCategories(mergedCategories);
      setUploadedVideos(nextVideos || []);
    }).catch(() => {});
  }, []);
  useEffect(() => { document.title = 'Xxix'; }, []);
  useEffect(() => { const onStorage = (event) => { if (event.key === 'xistudio:categories') setCategories(parseCategories(event.newValue)); }; window.addEventListener('storage', onStorage); return () => window.removeEventListener('storage', onStorage); }, []);
  useEffect(() => {
    const handlePrompt = (event) => { event.preventDefault(); setInstallPrompt(event); };
    const handleInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', handlePrompt); window.removeEventListener('appinstalled', handleInstalled); };
  }, []);
  useEffect(() => { writeStorage('xistudio:saved-videos', [...saved]); }, [saved]);
  useEffect(() => { writeStorage('xistudio:video-stats', videoStats); }, [videoStats]);
  useEffect(() => { writeStorage('xistudio:video-reactions', reactions); }, [reactions]);

  const videos = useMemo(() => [...uploadedVideos, ...fallbackVideos], [uploadedVideos]);
  const findVideo = (id) => videos.find((video) => String(video.id) === String(id));

  const applyHistoryView = (state) => {
    if (state?.view === 'video') { setSelectedVideo(findVideo(state.id) || null); setSelectedCreator(null); setActiveTab('discover'); }
    else if (state?.view === 'creator') { setSelectedVideo(null); setSelectedCreator(creators.find((creator) => creator.name === state.name) || null); setActiveTab('discover'); }
    else if (state?.view === 'saved') { setSelectedVideo(null); setSelectedCreator(null); setActiveTab('saved'); }
    else { setSelectedVideo(null); setSelectedCreator(null); setActiveTab('discover'); }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initial = params.get('watch') ? { view: 'video', id: params.get('watch') } : params.get('creator') ? { view: 'creator', name: params.get('creator') } : params.get('saved') ? { view: 'saved' } : { view: 'home' };
    if (!window.history.state?.xistudio) window.history.replaceState({ xistudio: true, ...initial }, '', window.location.href);
    applyHistoryView(window.history.state || initial);
    const onPopState = (event) => applyHistoryView(event.state);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [videos]);

  const openHistoryView = (nextState, nextUrl, apply) => {
    window.history.pushState({ xistudio: true, ...nextState }, '', nextUrl);
    apply();
  };
  const openVideo = (video) => openHistoryView({ view: 'video', id: video.id }, `/?watch=${encodeURIComponent(video.id)}`, () => { setSelectedVideo(video); setSelectedCreator(null); setActiveTab('discover'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  const openCreator = (creator) => openHistoryView({ view: 'creator', name: creator.name }, `/?creator=${encodeURIComponent(creator.name)}`, () => { setSelectedCreator(creator); setSelectedVideo(null); setActiveTab('discover'); });
  const openSaved = () => openHistoryView({ view: 'saved' }, '/?saved=1', () => { setActiveTab('saved'); setSelectedVideo(null); setSelectedCreator(null); });
  const closeView = () => { if (window.history.state?.xistudio && window.history.state.view !== 'home') window.history.back(); else applyHistoryView({ view: 'home' }); };

  const filteredVideos = useMemo(() => {
    const query = search.trim().toLowerCase();
    return videos.filter((video) => {
      const viewCount = parseMetric(video.views);
      const matchesCategory = activeCategory === 'All' || video.category === activeCategory || (activeCategory === 'Trending' && viewCount > 15000);
      const haystack = [video.title, video.creator, video.category, video.format, ...(video.tags || [])].filter(Boolean).join(' ').toLowerCase();
      return matchesCategory && (!query || haystack.includes(query));
    });
  }, [activeCategory, search, videos]);
  const savedVideos = useMemo(() => videos.filter((video) => saved.has(video.id)), [saved, videos]);
  const searchSuggestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return [];
    return videos.filter((video) => [video.title, video.creator, video.category, ...(video.tags || [])].filter(Boolean).join(' ').toLowerCase().includes(query)).slice(0, 6);
  }, [search, videos]);

  const showToast = (message) => { setToast(message); window.clearTimeout(showToast.timer); showToast.timer = window.setTimeout(() => setToast(''), 2400); };
  const openMobileSearch = () => { setMobileSearchOpen(true); window.requestAnimationFrame(() => searchInputRef.current?.focus()); };
  const toggleSaved = (video) => setSaved((current) => { const next = new Set(current); next.has(video.id) ? (next.delete(video.id), showToast('Removed from your saved videos')) : (next.add(video.id), showToast('Saved to your videos')); return next; });
  const requestInstall = async () => {
    if (installPrompt) {
      setInstallHelpOpen(false);
      installPrompt.prompt();
      await installPrompt.userChoice.catch(() => null);
      setInstallPrompt(null);
      return;
    }
    setInstallHelpOpen(true);
  };
  const shareVideo = async (video) => {
    const url = `${window.location.origin}/?watch=${encodeURIComponent(video.id)}`;
    try { if (navigator.share) await navigator.share({ title: video.title, text: `Watch ${video.title} on X iSTUDIO`, url }); else await navigator.clipboard.writeText(url); showToast(navigator.share ? 'Share sheet opened' : 'Video link copied'); }
    catch { showToast('Sharing is ready for this video'); }
  };
  const openCategory = (category) => { setActiveCategory(category); setSearch(''); setActiveTab('discover'); setSelectedVideo(null); setSelectedCreator(null); if (window.history.state?.view !== 'home') window.history.replaceState({ xistudio: true, view: 'home' }, '', '/'); document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const showDiscover = () => { setActiveTab('discover'); setActiveCategory('All'); setSearch(''); setSelectedVideo(null); setSelectedCreator(null); if (window.history.state?.xistudio && window.history.state.view !== 'home') window.history.replaceState({ xistudio: true, view: 'home' }, '', '/'); document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const submitSearch = (video) => { if (video) { setSearch(video.title); setSearchFocused(false); } document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const updateVideoReaction = (video, type) => setReactions((current) => {
    const prior = current[video.id] || { type: null, likes: parseMetric(video.likes) };
    const nextType = prior.type === type ? null : type;
    const likes = Math.max(0, (prior.likes || parseMetric(video.likes)) + (type === 'like' ? (nextType === 'like' ? 1 : prior.type === 'like' ? -1 : 0) : prior.type === 'like' ? -1 : 0));
    return { ...current, [video.id]: { type: nextType, likes } };
  });
  const incrementView = (video) => setVideoStats((current) => ({ ...current, [video.id]: (current[video.id] || 0) + 1 }));
  return <div className="app-shell">
    <div className="topline"><span>{settings.topline}</span><span className="topline-note"><Sparkles size={12} /> {settings.topNote}</span></div>
    <header className="site-header">
      <a className="brand-link" href="#top" aria-label={`${settings.siteName} home`} onClick={showDiscover}><Brand settings={settings} /></a>
      <nav className={`main-nav ${mobileMenu ? 'is-open' : ''}`}>
        <a href="#discover" className={activeTab === 'discover' ? 'active' : ''} onClick={() => { showDiscover(); setMobileMenu(false); }}>Discover</a><a href="#discover" onClick={() => { openCategory('All'); setMobileMenu(false); }}>Categories</a><a href="#creators" onClick={() => setMobileMenu(false)}>Creators</a><button type="button" className={activeTab === 'saved' ? 'saved-nav active' : 'saved-nav'} onClick={() => { openSaved(); setMobileMenu(false); }}><Bookmark size={14} fill={activeTab === 'saved' ? 'currentColor' : 'none'} /> Saved <span>{savedVideos.length}</span></button>
      </nav>
      <div className="header-actions"><button type="button" className={`mobile-search-trigger ${mobileSearchOpen ? 'is-hidden' : ''}`} onClick={openMobileSearch} aria-label="Open search"><Search size={22} /></button><div className={`search-wrap ${mobileSearchOpen ? 'mobile-search-open' : ''}`}><label className="search-box"><Search size={17} strokeWidth={2.2} /><input ref={searchInputRef} value={search} onFocus={() => { setSearchFocused(true); setMobileSearchOpen(true); }} onChange={(event) => { setSearch(event.target.value); setActiveTab('discover'); }} onKeyDown={(event) => { if (event.key === 'Enter') submitSearch(searchSuggestions[0]); }} placeholder="Search videos..." aria-label="Search videos" />{search && <button type="button" className="clear-search" onClick={() => { setSearch(''); searchInputRef.current?.focus(); }} aria-label="Clear search"><X size={14} /></button>}</label>{searchFocused && search && <div className="search-suggestions" onMouseDown={(event) => event.preventDefault()}>{searchSuggestions.length ? searchSuggestions.map((video) => <button type="button" key={video.id} onClick={() => submitSearch(video)}><img src={assetUrl(video)} alt="" /><span><strong>{video.title}</strong><small>{video.creator || 'X iSTUDIO creator'} · {video.category}</small></span><ArrowUpRight size={14} /></button>) : <p>No matching videos yet.</p>}</div>}</div><button type="button" className="header-saved-button" onClick={openSaved} aria-label={`Open saved videos, ${savedVideos.length} saved`}><Bookmark size={17} fill={activeTab === 'saved' ? 'currentColor' : 'none'} /><span>{savedVideos.length}</span></button><a className="admin-link" href="/admin" aria-label="Open admin"><Settings2 size={16} /></a><button className="mobile-toggle" type="button" onClick={() => setMobileMenu((open) => !open)} aria-label="Toggle navigation"><Menu size={21} /></button></div>
    </header>

    <main id="top">
      <CategoryStrip categories={categories} activeTab={activeTab} activeCategory={activeCategory} savedCount={savedVideos.length} onSaved={openSaved} onCategory={openCategory} />
      {selectedVideo ? <WatchPage key={selectedVideo.id} video={selectedVideo} videos={videos} saved={saved.has(selectedVideo.id)} stats={videoStats} reaction={reactions[selectedVideo.id] || { type: null, likes: parseMetric(selectedVideo.likes) }} onClose={closeView} onOpen={openVideo} onSave={() => toggleSaved(selectedVideo)} onShare={() => shareVideo(selectedVideo)} onReact={(type) => updateVideoReaction(selectedVideo, type)} onView={() => incrementView(selectedVideo)} onToast={showToast} /> : <>
        <section className="content-section"><div className="section-heading-row"><div><p className="overline">{activeTab === 'saved' ? 'Private to this browser' : settings.gridEyebrow}</p><h2>{activeTab === 'saved' ? 'Saved videos' : search ? `Results for “${search}”` : activeCategory === 'All' ? settings.gridTitle : activeCategory}</h2></div><div className="heading-actions"><span className="result-count">{activeTab === 'saved' ? savedVideos.length : filteredVideos.length} videos</span><button className="install-button" type="button" onClick={requestInstall} aria-label="Install X iSTUDIO app"><Download size={16} /> <span>Install app</span></button></div></div>{(activeTab === 'saved' ? savedVideos : filteredVideos).length ? <div className="video-grid">{(activeTab === 'saved' ? savedVideos : filteredVideos).map((video) => <VideoCard key={video.id} video={video} saved={saved.has(video.id)} onOpen={() => openVideo(video)} onSave={() => toggleSaved(video)} />)}</div> : <div className="empty-state"><Bookmark size={28} /><h3>{activeTab === 'saved' ? 'Your saved shelf is empty.' : 'No videos match that search.'}</h3><p>{activeTab === 'saved' ? 'Tap the bookmark on any video to keep it here across refreshes.' : 'Try a title, creator, category, or keyword from the video description.'}</p><button type="button" className="text-button" onClick={showDiscover}>Back to discovery <ArrowUpRight size={15} /></button></div>}</section>
        <section className="creator-section" id="creators"><div className="section-heading-row creator-heading"><div><p className="overline">{settings.creatorEyebrow}</p><h2>{titleLines(settings.creatorTitle).map((line, index, lines) => <span key={`${line}-${index}`} className="split-title-line">{index === lines.length - 1 ? <em>{line}</em> : line}</span>)}</h2></div><button type="button" className="text-button" onClick={() => document.getElementById('creators')?.scrollIntoView({ behavior: 'smooth' })}>Browse creators <ArrowUpRight size={15} /></button></div><div className="creator-grid">{creators.map((creator, index) => <button type="button" className="creator-card" key={creator.name} onClick={() => openCreator(creator)}><span className="creator-index">0{index + 1}</span><img src={creator.image} alt="" /><span className="creator-info"><strong>{creator.name}</strong><span>{creator.role}</span><small>{creator.count} <ArrowUpRight size={12} /></small></span></button>)}</div></section>
      </>}
    </main>

    <footer className="site-footer"><a className="brand-link" href="#top" onClick={showDiscover}><Brand settings={settings} compact /></a><span>{settings.footerTagline || 'Watch. Enjoy. Share.'}</span><div>{categories.map((category) => <a key={category} href="#discover" onClick={() => openCategory(category)}>{category}</a>)}<a href="#creators">Creators</a><a href="/admin">Admin</a><button type="button" onClick={openSaved}>Saved</button></div><span>© 2026 {settings.siteName}</span></footer>
    {selectedCreator && <CreatorDialog creator={selectedCreator} videos={videos.filter((video) => video.creator === selectedCreator.name)} onClose={closeView} onOpen={openVideo} />}
    {toast && <div className="toast"><Check size={15} /> {toast}</div>}
    {installHelpOpen && <InstallHelpModal onClose={() => setInstallHelpOpen(false)} onInstall={installPrompt ? requestInstall : undefined} />}
  </div>;
}

function InstallHelpModal({ onClose, onInstall }) {
  const initialPlatform = /android/i.test(navigator.userAgent) ? 'android' : /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios' : 'desktop';
  const [platform, setPlatform] = useState(initialPlatform);
  const cards = {
    android: { label: 'Android', detail: <>In Chrome, tap <b>Install app</b> or <b>Add to Home screen</b>, then confirm.</>, action: onInstall ? 'Install on Android' : 'Android install steps' },
    ios: { label: 'iPhone or iPad', detail: <>In Safari, tap <b>Share</b>, choose <b>Add to Home Screen</b>, then tap Add.</>, action: 'iPhone / iPad install steps' },
    desktop: { label: 'Desktop', detail: <>Use the install icon in your browser address bar, or open the browser menu and choose <b>Install X iSTUDIO</b>.</>, action: 'Desktop install steps' },
  };
  const selected = cards[platform];
  return <div className="install-modal-backdrop" role="presentation" onClick={onClose}><section className="install-modal" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={(event) => event.stopPropagation()}><button type="button" className="install-modal-close" onClick={onClose} aria-label="Close install instructions"><X size={18} /></button><Download size={25} className="install-modal-icon" /><p className="overline">Take X iSTUDIO with you</p><h2 id="install-title">Install the app</h2><p className="install-modal-intro">Choose your device for the exact install action.</p><div className="install-steps">{Object.entries(cards).map(([key, card]) => <button type="button" key={key} className={`install-platform-card${platform === key ? ' active' : ''}`} onClick={() => setPlatform(key)} aria-pressed={platform === key}><strong>{card.label}</strong><span>{platform === key ? card.detail : 'Tap to view install instructions.'}</span></button>)}</div><div className="install-selected-action"><p><strong>{selected.label}</strong> selected</p><button type="button" className="button button-dark" onClick={platform === 'android' && onInstall ? onInstall : undefined}>{selected.action}</button></div><button type="button" className="button button-dark" onClick={onClose}>Got it</button></section></div>;
}

function CategoryStrip({ categories, activeTab, activeCategory, savedCount, onSaved, onCategory }) {
  return <section className="category-strip" id="discover"><div className="section-label"><Flame size={15} /><span>{activeTab === 'saved' ? 'Your collection' : 'Explore categories'}</span></div><div className="category-scroller"><button type="button" className={activeTab === 'saved' ? 'category-pill active' : 'category-pill'} onClick={onSaved}><Bookmark size={13} /> Saved <span className="pill-badge">{savedCount}</span></button>{['All', ...categories].map((category) => { const Icon = categoryIcons[category] || Sparkles; return <button type="button" key={category} className={activeTab === 'discover' && activeCategory === category ? 'category-pill active' : 'category-pill'} onClick={() => onCategory(category)}><Icon size={14} />{category}</button>; })}</div><button className="circle-button" type="button" onClick={() => onCategory('All')} aria-label="Show all categories"><ArrowUpRight size={18} /></button></section>;
}

function VideoCard({ video, saved, onOpen, onSave }) {
  return <article className="video-card"><button type="button" className="card-image" onClick={onOpen}><img src={assetUrl(video)} alt="" /><span className="duration"><Clock3 size={12} />{video.duration}</span><span className="play-hover"><Play size={20} fill="currentColor" /></span>{video.isUploaded && <span className="uploaded-badge"><FileVideo size={11} /> owner upload</span>}</button><div className="card-details"><div className="card-topline"><span>{video.category}</span><button type="button" className={saved ? 'save-icon saved' : 'save-icon'} onClick={onSave} aria-label={saved ? `Remove ${video.title} from saved` : `Save ${video.title}`}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'} /></button></div><button type="button" className="card-title" onClick={onOpen}>{video.title}</button><div className="card-meta"><span>{video.creator || 'X iSTUDIO creator'}</span><span>{video.views || 'new'} views</span></div></div></article>;
}

function WatchPage({ video, videos, saved, stats, reaction, onClose, onOpen, onSave, onShare, onReact, onView, onToast }) {
  const playerRef = useRef(null);
  const frameRef = useRef(null);
  const startedRef = useRef(false);
  const [duration, setDuration] = useState(parseDuration(video.duration));
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [captionOn, setCaptionOn] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [moreOpen, setMoreOpen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const playable = Boolean(video.videoUrl);
  const related = useMemo(() => videos.filter((candidate) => candidate.id !== video.id && (candidate.category === video.category || candidate.creator === video.creator || parseMetric(candidate.views) > 15000)).slice(0, 6), [video, videos]);
  const totalDuration = duration || parseDuration(video.duration) || 1;
  const shownViews = formatMetric(parseMetric(video.views) + (stats[video.id] || 0));

  useEffect(() => {
    startedRef.current = false; setCurrentTime(0); setDuration(parseDuration(video.duration)); setIsPlaying(false); setSettingsOpen(false); setMoreOpen(false); setSpeed(1); setControlsVisible(false);
    if (playable) { const timer = window.setTimeout(() => playerRef.current?.play().catch(() => {}), 140); return () => window.clearTimeout(timer); }
    setIsPlaying(true); onView();
  }, [video.id]);
  useEffect(() => {
    if (playable || !isPlaying) return undefined;
    const timer = window.setInterval(() => setCurrentTime((time) => time >= totalDuration ? 0 : time + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, playable, totalDuration]);


  const markStarted = () => { setIsPlaying(true); if (!startedRef.current) { startedRef.current = true; onView(); } };
  const toggleSurfaceControls = (event) => { if (event.target.closest('button, input')) return; setControlsVisible((visible) => !visible); };
  const togglePlay = () => {
    if (playable && playerRef.current) { if (playerRef.current.paused) playerRef.current.play().catch(() => {}); else playerRef.current.pause(); }
    else { setIsPlaying((playing) => !playing); if (!startedRef.current) { startedRef.current = true; onView(); } }
  };
  const seek = (event) => { const next = Number(event.target.value); setCurrentTime(next); if (playerRef.current) playerRef.current.currentTime = next; };
  const changeSpeed = (next) => { setSpeed(next); setSettingsOpen(false); if (playerRef.current) playerRef.current.playbackRate = next; onToast(`Playback speed ${next}×`); };
  const toggleMute = () => { setIsMuted((muted) => !muted); if (playerRef.current) playerRef.current.muted = !playerRef.current.muted; };
  const toggleFullscreen = () => { const target = frameRef.current; if (!document.fullscreenElement && target?.requestFullscreen) target.requestFullscreen(); else if (document.exitFullscreen) document.exitFullscreen(); };

  return <section className="watch-page">
    <div className="watch-page-top"><button type="button" className="watch-back" onClick={onClose}><ChevronLeft size={18} /> Back to discovery</button><span className="watch-kicker"><span className="neon-dot"></span> Now watching</span></div>
    <div className="watch-layout">
      <div className="watch-main-column">
        <div className="watch-player-frame" ref={frameRef}>
          {playable ? <video ref={playerRef} className="watch-player" poster={assetUrl(video)} src={video.videoUrl} playsInline preload="metadata" onClick={toggleSurfaceControls} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || totalDuration)} onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)} onPlay={markStarted} onPause={() => setIsPlaying(false)} onEnded={() => setIsPlaying(false)}><track kind="captions" /></video> : <div onClick={toggleSurfaceControls} className={`watch-poster ${isPlaying ? 'is-playing' : ''}`} style={{ backgroundImage: `linear-gradient(180deg, rgba(5,2,11,.08), rgba(5,2,11,.82)), url(${assetUrl(video)})` }}><div className="watch-poster-badge">X iSTUDIO preview</div><div className="watch-poster-copy"><span>Visual preview</span><strong>{video.title}</strong></div></div>}
          <span className="watch-hd">HD</span>
          <button type="button" className={`watch-center-play ${controlsVisible ? '' : 'is-hidden'}`} onClick={togglePlay} aria-label={isPlaying ? 'Pause video' : 'Play video'}>{isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}</button>
          {captionOn && <div className="watch-caption">Captions enabled for this video</div>}
          <div className={`watch-controls ${controlsVisible ? 'is-visible' : 'is-hidden'}`}><input className="watch-progress" type="range" min="0" max={totalDuration} step="0.1" value={Math.min(currentTime, totalDuration)} onChange={seek} aria-label="Seek video" /><div className="watch-control-row"><button type="button" className="player-control" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><span className="watch-time">{formatClock(currentTime)} / {formatClock(totalDuration)}</span><div className="watch-control-spacer" />{playable && <button type="button" className="player-control volume-control" onClick={toggleMute} aria-label={isMuted ? 'Unmute' : 'Mute'}>{isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>}<button type="button" className={`player-control ${captionOn ? 'is-active' : ''}`} onClick={() => setCaptionOn((value) => !value)} aria-label="Toggle captions"><Captions size={17} /></button><div className="player-settings-wrap"><button type="button" className="player-control" onClick={() => setSettingsOpen((value) => !value)} aria-label="Playback settings"><Settings size={17} /></button>{settingsOpen && <div className="player-menu"><strong>Playback speed</strong>{[.75, 1, 1.25, 1.5, 2].map((option) => <button type="button" className={speed === option ? 'active' : ''} key={option} onClick={() => changeSpeed(option)}>{option}×</button>)}</div>}</div><button type="button" className="player-control" onClick={toggleFullscreen} aria-label="Enter fullscreen"><Maximize2 size={17} /></button></div></div>
        </div>
        <div className="watch-title-row"><div><p className="watch-overline"><Flame size={14} /> {video.category} / {video.format || 'Featured video'}</p><h1>{video.title}</h1></div><button type="button" className="watch-mobile-more" onClick={() => setMoreOpen((open) => !open)} aria-label="More video actions"><MoreHorizontal size={22} /></button></div>
        <div className="watch-channel-row"><div className="watch-channel"><span className="watch-avatar">{initials(video.creator || 'X iSTUDIO')}</span><div><strong>{video.creator || 'X iSTUDIO creator'} <BadgeCheck size={15} /></strong><span>{video.subscribers || '128K'} subscribers</span></div></div><div className="watch-actions"><div className="watch-like-group"><button type="button" className={reaction.type === 'like' ? 'is-active' : ''} onClick={() => onReact('like')}><ThumbsUp size={16} fill={reaction.type === 'like' ? 'currentColor' : 'none'} /> {formatMetric(reaction.likes || parseMetric(video.likes))}</button><button type="button" className={reaction.type === 'dislike' ? 'is-active' : ''} onClick={() => onReact('dislike')}><ThumbsDown size={16} fill={reaction.type === 'dislike' ? 'currentColor' : 'none'} /></button></div><button type="button" onClick={onShare}><Share2 size={16} /> Share</button><button type="button" onClick={onSave} className={saved ? 'is-active' : ''}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save'}</button><button type="button" className="watch-desktop-more" onClick={() => setMoreOpen((open) => !open)} aria-label="More video actions"><MoreHorizontal size={19} /></button></div>{moreOpen && <div className="watch-more-menu"><button type="button" onClick={() => { onSave(); setMoreOpen(false); }}><Bookmark size={15} /> {saved ? 'Remove from saved' : 'Save to library'}</button><button type="button" onClick={() => { onShare(); setMoreOpen(false); }}><Copy size={15} /> Copy or share link</button><button type="button" onClick={() => { onToast('Thanks — this report has been noted'); setMoreOpen(false); }}><Flag size={15} /> Report video</button></div>}</div>
      </div>
      <aside className="watch-sidebar"><div className="sidebar-heading"><div><span className="watch-overline">Up next</span><h2>Keep watching</h2></div><span>{related.length} videos</span></div><div className="watch-related-list">{related.map((item) => <RelatedWatchCard key={item.id} video={item} onOpen={() => onOpen(item)} onMore={() => onToast(`${item.title} added to your queue`)} />)}</div></aside>
    </div>
    <div className="watch-mobile-related"><div className="sidebar-heading"><div><span className="watch-overline">More from X iSTUDIO</span><h2>Recommended</h2></div><span>{related.length} videos</span></div><div className="watch-related-grid">{related.map((item) => <RelatedWatchCard key={item.id} video={item} onOpen={() => onOpen(item)} onMore={() => onToast(`${item.title} added to your queue`)} />)}</div></div>
  </section>;
}

function RelatedWatchCard({ video, onOpen, onMore }) {
  return <article className="watch-related-card"><button type="button" className="related-watch-hit" onClick={onOpen}><span className="related-watch-thumb"><img src={assetUrl(video)} alt="" /><span>{video.duration}</span></span><span className="related-watch-copy"><strong>{video.title}</strong><small>{video.creator || 'X iSTUDIO creator'}</small><small>{video.views || 'new'} views • {video.uploadedAt || 'today'}</small></span></button><button type="button" className="related-more" onClick={(event) => { event.stopPropagation(); onMore(); }} aria-label={`More actions for ${video.title}`}><MoreHorizontal size={17} /></button></article>;
}

function readStorage(key, fallback) { try { const value = JSON.parse(localStorage.getItem(key)); return value === null || value === undefined ? (fallback instanceof Array ? new Set(fallback) : fallback) : (key === 'xistudio:saved-videos' ? new Set(value) : value); } catch { return fallback instanceof Array ? new Set(fallback) : fallback; } }
function writeStorage(key, value) { try { localStorage.setItem(key, JSON.stringify(value instanceof Set ? [...value] : value)); } catch {} }
function parseMetric(value) { if (typeof value === 'number') return value; const match = String(value || '0').toLowerCase().match(/^([\d.]+)\s*([km])?/); if (!match) return 0; const number = Number(match[1]); return match[2] === 'm' ? number * 1000000 : match[2] === 'k' ? number * 1000 : number; }
function formatMetric(value) { const number = Number(value || 0); if (number >= 1000000) return `${(number / 1000000).toFixed(number >= 10000000 ? 0 : 1).replace('.0', '')}M`; if (number >= 1000) return `${(number / 1000).toFixed(number >= 10000 ? 0 : 1).replace('.0', '')}K`; return String(Math.round(number)); }
function parseDuration(value) { const parts = String(value || '0:00').split(':').map(Number); return parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0] * 3600 + parts[1] * 60 + parts[2]; }
function formatClock(value) { const seconds = Math.max(0, Math.floor(value || 0)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }
function initials(value) { return String(value || 'X').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(); }
function relativeTime(value) { const minutes = Math.max(1, Math.floor((Date.now() - value) / 60000)); return minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago`; }

function AdminDashboard({ uploadOnly = false }) {
  const [session, setSession] = useState({ loading: true, user: null });
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [draft, setDraft] = useState(DEFAULT_SETTINGS);
  const [categoryDraft, setCategoryDraft] = useState(DEFAULT_CATEGORIES);
  const [videos, setVideos] = useState([]);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [upload, setUpload] = useState({ file: null, previewUrl: '', title: '', category: DEFAULT_CATEGORIES[0], duration: 0, videoHeight: 0, thumbnailTime: 0, thumbnailDataUrl: '', thumbnailFile: null, thumbnailPreviewUrl: '', quality: 'Auto', visibility: 'Public', allowComments: true, progress: 0, status: '', error: '' });
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [authMode, setAuthMode] = useState(null);
  useEffect(() => { document.title = 'Xxix'; }, []);
  useEffect(() => { const handlePrompt = (event) => { event.preventDefault(); setInstallPrompt(event); }; const handleInstalled = () => setInstallPrompt(null); window.addEventListener('beforeinstallprompt', handlePrompt); window.addEventListener('appinstalled', handleInstalled); return () => { window.removeEventListener('beforeinstallprompt', handlePrompt); window.removeEventListener('appinstalled', handleInstalled); }; }, []);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const loadAdmin = async () => {
    try {
      const [sessionData, settingsData] = await Promise.all([api('/api/auth/session'), api('/api/settings')]);
      setSession({ loading: false, user: sessionData.user, ownerEmail: sessionData.ownerEmail });
      const brandedSettings = { ...DEFAULT_SETTINGS, ...settingsData, siteName: settingsData.siteName || DEFAULT_SETTINGS.siteName, logoUrl: settingsData.logoUrl || EXISTING_LOGO_URL };
      setSettings(brandedSettings);
      setDraft(brandedSettings);
      const loadedCategories = parseCategories(brandedSettings.categories);
      setCategoryDraft(loadedCategories.length ? loadedCategories : DEFAULT_CATEGORIES);
      setUpload((current) => ({ ...current, category: (loadedCategories[0] || DEFAULT_CATEGORIES[0]) }));
      if (sessionData.user?.isOwner) setVideos(await api('/api/admin/videos'));
    } catch (error) { setSession({ loading: false, user: null, error: error.message }); }
  };
  useEffect(() => { loadAdmin(); }, []);
  useEffect(() => {
    if (!supabaseConfigured) return undefined;
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT') {
        (async () => { await mirrorSessionCookie(); if (event === 'SIGNED_IN') loadAdmin(); })();
      }
    });
    return () => subscription.subscription?.unsubscribe();
  }, []);

  const requestInstall = async () => { if (installPrompt) { setInstallHelpOpen(false); installPrompt.prompt(); await installPrompt.userChoice.catch(() => null); setInstallPrompt(null); } else setInstallHelpOpen(true); };
  const logout = async () => {
    try { if (supabaseConfigured) await supabase.auth.signOut(); } catch {}
    document.cookie = 'reelr_sb_session=; path=/; max-age=0; SameSite=Lax';
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };
  const updateDraft = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const updateCategory = (index, value) => setCategoryDraft((current) => current.map((category, itemIndex) => itemIndex === index ? value : category));
  const addCategory = () => setCategoryDraft((current) => [...current, `Category ${current.length + 1}`]);
  const removeCategory = (index) => setCategoryDraft((current) => current.length <= 1 ? current : current.filter((_, itemIndex) => itemIndex !== index));

  const uploadAsset = async (file, kind, onProgress) => {
    const contentType = uploadMimeType(file, kind);
    const intent = await api('/api/uploads/presign', { method: 'POST', body: JSON.stringify({ kind, filename: file.name, contentType, size: file.size }) });
    await new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('PUT', intent.uploadUrl);
      request.setRequestHeader('Content-Type', contentType);
      request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress?.(event.loaded / event.total); };
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) return resolve();
        const responseHint = String(request.responseText || '').replace(/\s+/g, ' ').trim().slice(0, 240);
        reject(new Error(`${kind} storage upload failed (HTTP ${request.status}${request.statusText ? ` ${request.statusText}` : ''})${responseHint ? `: ${responseHint}` : '. Check the selected file type, size, and connection.'}`));
      };
      request.onerror = () => reject(new Error(`${kind} storage upload could not reach storage. Check your connection and try again.`));
      request.onabort = () => reject(new Error(`${kind} upload was cancelled before it finished.`));
      request.send(file);
    });
    return intent;
  };

  const saveSiteSettings = async (event) => {
    event.preventDefault(); setNotice(''); setBusy(true);
    try {
      let nextDraft = { ...draft, categories: JSON.stringify(categoryDraft.map((category) => category.trim()).filter(Boolean)) };
      if (logoFile) { setNotice('Uploading your logo…'); const logoIntent = await uploadAsset(logoFile, 'logo'); nextDraft = { ...draft, logoUrl: logoIntent.assetUrl, logoIntentId: logoIntent.intentId }; }
      const savedSettings = await api('/api/settings', { method: 'PUT', body: JSON.stringify(nextDraft) });
      const nextSettings = { ...savedSettings, categories: JSON.stringify(parseCategories(savedSettings.categories)) };
      setSettings(nextSettings); setDraft(nextSettings); setCategoryDraft(parseCategories(nextSettings.categories)); localStorage.setItem('xistudio:categories', JSON.stringify(parseCategories(nextSettings.categories))); setLogoFile(null); setLogoPreview(''); setNotice('Brand and copy changes saved.');
    } catch (error) { setNotice(error.message); } finally { setBusy(false); }
  };

  const handleLogoFile = (event) => { const file = event.target.files?.[0]; if (!file) return; setLogoFile(file); setLogoPreview(URL.createObjectURL(file)); };
  const captureThumbnail = () => {
    const video = videoRef.current; const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) { setUpload((current) => ({ ...current, error: 'This video is not ready for frame capture yet. Try seeking once more.' })); return; }
    try {
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      const context = canvas.getContext('2d'); context.drawImage(video, 0, 0, canvas.width, canvas.height);
      setUpload((current) => ({ ...current, thumbnailDataUrl: canvas.toDataURL('image/jpeg', .86), error: '' }));
    } catch { setUpload((current) => ({ ...current, error: 'Your browser could not capture this frame. Try another MP4 or WebM file.' })); }
  };
  const handleVideoFile = (event) => { const file = event.target.files?.[0]; if (!file) return; const contentType = uploadMimeType(file, 'video'); if (!contentType.startsWith('video/')) { setUpload((current) => ({ ...current, error: 'Choose a supported video file: MP4, MKV, MOV, or AVI.' })); return; } setUpload((current) => ({ ...current, file, previewUrl: URL.createObjectURL(file), title: current.title || file.name.replace(/\.[^.]+$/, ''), thumbnailDataUrl: '', thumbnailFile: null, thumbnailPreviewUrl: '', videoHeight: 0, progress: 0, error: '', status: '' })); };
  const handleVideoMeta = () => { const duration = videoRef.current?.duration || 0; const videoHeight = videoRef.current?.videoHeight || 0; setUpload((current) => ({ ...current, duration, videoHeight, quality: current.quality === 'Auto' ? 'Auto' : qualityOptions(videoHeight).some((option) => option.value === current.quality) ? current.quality : 'Auto', thumbnailTime: Math.min(.1, Math.max(0, duration)) })); if (videoRef.current) videoRef.current.currentTime = Math.min(.1, Math.max(0, duration)); };
  const handleThumbTime = (event) => { const value = Number(event.target.value); setUpload((current) => ({ ...current, thumbnailTime: value, thumbnailFile: null, thumbnailPreviewUrl: '' })); if (videoRef.current) videoRef.current.currentTime = value; };
  const handleThumbnailFile = (event) => { const file = event.target.files?.[0]; if (!file || !file.type.startsWith('image/')) return; setUpload((current) => ({ ...current, thumbnailFile: file, thumbnailPreviewUrl: URL.createObjectURL(file), thumbnailDataUrl: '', error: '' })); };
  const qualityOptions = (height) => [{ value: 'Auto', label: 'Auto', minHeight: 0 }, { value: '2K (1440p)', label: '2K (1440p)', minHeight: 1440 }, { value: '4K (2160p)', label: '4K (2160p)', minHeight: 2160 }, { value: '1080p', label: '1080p', minHeight: 1080 }, { value: '720p', label: '720p', minHeight: 720 }, { value: '480p', label: '480p', minHeight: 480 }].map((option) => ({ ...option, supported: option.value === 'Auto' || (height > 0 && height >= option.minHeight) }));

  const publishVideo = async (event) => {
    event.preventDefault();
    if (!upload.file || !upload.title.trim() || !upload.category) { setUpload((current) => ({ ...current, error: 'Choose a video, add a title, and select a category.' })); return; }
    if (!upload.thumbnailDataUrl && !upload.thumbnailFile) { setUpload((current) => ({ ...current, error: 'Choose a thumbnail frame or upload a custom thumbnail.' })); return; }
    setBusy(true); setUpload((current) => ({ ...current, status: 'Preparing upload…', progress: 0, error: '' }));
    try {
      const videoIntent = await uploadAsset(upload.file, 'video', (ratio) => setUpload((current) => ({ ...current, progress: Math.round(ratio * 70), status: `Uploading video… ${Math.round(ratio * 70)}%` })));
      setUpload((current) => ({ ...current, status: 'Preparing thumbnail…', progress: 72 }));
      const thumbFile = upload.thumbnailFile || new File([await (await fetch(upload.thumbnailDataUrl)).blob()], `${upload.file.name}.jpg`, { type: 'image/jpeg' });
      const thumbnailIntent = await uploadAsset(thumbFile, 'thumbnail', (ratio) => setUpload((current) => ({ ...current, progress: 72 + Math.round(ratio * 23), status: `Uploading thumbnail… ${72 + Math.round(ratio * 23)}%` })));
      setUpload((current) => ({ ...current, status: 'Publishing to X iSTUDIO…', progress: 98 }));
      await api('/api/videos', { method: 'POST', body: JSON.stringify({ title: upload.title.trim(), category: upload.category, durationSeconds: Number.isFinite(upload.duration) ? upload.duration : 0, quality: upload.quality, visibility: upload.visibility, allowComments: upload.allowComments, videoPath: videoIntent.assetPath, thumbnailPath: thumbnailIntent.assetPath, videoIntentId: videoIntent.intentId, thumbnailIntentId: thumbnailIntent.intentId }) });
      setVideos(await api('/api/admin/videos'));
      setUpload({ file: null, previewUrl: '', title: '', category: categoryDraft[0] || DEFAULT_CATEGORIES[0], duration: 0, videoHeight: 0, thumbnailTime: 0, thumbnailDataUrl: '', thumbnailFile: null, thumbnailPreviewUrl: '', quality: 'Auto', visibility: 'Public', allowComments: true, progress: 100, status: 'Video published successfully.', error: '' });
    } catch (error) { setUpload((current) => ({ ...current, status: '', error: error.message })); } finally { setBusy(false); }
  };

  if (session.loading) return <AdminShell settings={settings}><div className="admin-loading"><LoaderCircle className="spin" size={24} /> Checking owner access…</div></AdminShell>;
  if (!session.user) return <AdminShell settings={settings}><AdminGate onAuthed={loadAdmin} authMode={authMode} setAuthMode={setAuthMode} ownerEmail={session.ownerEmail} /></AdminShell>;
  if (!session.user.isOwner) return <AdminShell settings={settings}><div className="admin-denied"><ShieldCheck size={30} /><h1>This studio is owner-only.</h1><p>You’re signed in as {session.user.email || 'a viewer'}, but this account is not on the X iSTUDIO owner allowlist.</p><div><a className="button button-dark" href="/">Back to viewing</a><button className="text-button" type="button" onClick={logout}>Sign out <LogOut size={15} /></button></div></div></AdminShell>;

  return <AdminShell settings={settings} user={session.user} onLogout={logout}>
    <div className={`admin-header ${uploadOnly ? 'upload-app-header' : ''}`}><div><p className="overline">{uploadOnly ? 'X iSTUDIO upload app' : 'Private studio'}</p><h1>{uploadOnly ? 'Publish quickly.' : 'Shape your library.'}</h1><p>{uploadOnly ? 'A focused upload workspace for publishing videos from your phone.' : 'Only your owner account can change the brand, publish videos, or mint storage uploads.'}</p></div><div className="admin-header-actions">{uploadOnly && <button type="button" className="upload-install-button" onClick={requestInstall}><Download size={15} /> Install App</button>}<a className="button button-dark" href={uploadOnly ? '/admin' : '/admin/upload'}>{uploadOnly ? 'Open full admin' : 'Install upload app'} <ExternalLink size={15} /></a><span className="owner-badge"><ShieldCheck size={14} /> owner verified</span></div></div>
    <div className="admin-grid">
      {!uploadOnly && <section className="admin-panel settings-panel"><div className="panel-heading"><div><p className="overline">01 / brand system</p><h2>Logo & language</h2></div><Settings2 size={19} /></div><form onSubmit={saveSiteSettings}><div className="logo-upload"><div className="logo-preview">{logoPreview || draft.logoUrl ? <img src={logoPreview || draft.logoUrl} alt="Current logo" /> : <Brand settings={draft} />}</div><div><label className="field-label">Optional logo file</label><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleLogoFile} /><small>Upload a logo, or paste a hosted image URL below.</small></div></div><label className="field"><span>Logo image URL</span><input value={draft.logoUrl} onChange={(event) => updateDraft('logoUrl', event.target.value)} placeholder="https://… or /manus-storage/public/…" /></label><div className="settings-fields">{editorFields.map(([key, label, hint]) => <label className={`field ${key.includes('Description') || key.includes('Body') || key.includes('Title') ? 'field-wide' : ''}`} key={key}><span>{label}</span>{key.includes('Description') || key.includes('Body') || key.includes('Title') ? <textarea rows={key.includes('Title') ? 2 : 3} value={draft[key]} onChange={(event) => updateDraft(key, event.target.value)} /> : <input value={draft[key]} onChange={(event) => updateDraft(key, event.target.value)} />}<small>{hint}</small></label>)}</div><div className="category-manager"><div className="category-manager-heading"><div><span className="field-label">Category manager</span><small>Edit the pills and upload choices used across the app.</small></div><button type="button" className="text-button" onClick={addCategory}><Plus size={14} /> Add category</button></div><div className="category-manager-list">{categoryDraft.map((category, index) => <div className="category-manager-row" key={`${index}-${category}`}><input value={category} onChange={(event) => updateCategory(index, event.target.value)} aria-label={`Category ${index + 1}`} /><button type="button" className="icon-button" onClick={() => removeCategory(index)} aria-label={`Remove ${category}`}><X size={15} /></button></div>)}</div></div><div className="form-footer"><span className="save-note">{notice && <><Check size={14} /> {notice}</>}</span><button className="button button-dark" type="submit" disabled={busy}><Save size={15} /> Save changes</button></div></form></section>}

      <section className="admin-panel upload-panel mobile-upload-form"><div className="panel-heading"><div><p className="overline">X iSTUDIO / ADMIN</p><h2>Upload video</h2></div><Bell size={19} /></div><form onSubmit={publishVideo}>
        <section className="upload-step upload-video-step"><div className="upload-step-heading"><CloudUpload size={28} /><div><span>01 / UPLOAD VIDEO</span><small>Select a video from your phone</small></div></div><label className="mobile-dropzone"><input type="file" accept="video/*,.mp4,.mkv,.mov,.avi" onChange={handleVideoFile} /><CloudUpload size={34} /><strong>{upload.file ? upload.file.name : 'Tap to select or drag & drop'}</strong><small>{upload.file ? `${(upload.file.size / 1024 / 1024).toFixed(1)} MB selected` : 'MP4, MKV, MOV, AVI · max 2GB'}</small><span className="mobile-action-button">Choose Video</span></label>{upload.file && <div className="selected-file"><FileVideo size={16} /><span>{upload.file.name}</span><small>{upload.file.type || 'video file'}</small></div>}</section>
        <section className="upload-step"><div className="upload-step-heading"><ImageIcon size={22} /><div><span>02 / VIDEO THUMBNAIL</span><small>Auto from video or upload your own</small></div></div>{upload.previewUrl && <video ref={videoRef} className="mobile-video-preview" src={upload.previewUrl} controls muted playsInline onLoadedMetadata={handleVideoMeta} onSeeked={captureThumbnail} onError={() => setUpload((current) => ({ ...current, error: 'This browser could not decode the video. Try another supported video.' }))} />}{(upload.thumbnailDataUrl || upload.thumbnailPreviewUrl) ? <div className="mobile-thumbnail-preview"><img src={upload.thumbnailPreviewUrl || upload.thumbnailDataUrl} alt="Video thumbnail preview" /><button type="button" className="thumbnail-edit" onClick={() => videoRef.current?.focus()} aria-label="Edit thumbnail frame"><Edit3 size={15} /></button></div> : <div className="mobile-thumbnail-empty"><ImageIcon size={24} /><span>Thumbnail preview appears here</span></div>}<div className="thumbnail-action-row"><button type="button" className="secondary-upload-button" onClick={() => videoRef.current && captureThumbnail()} disabled={!upload.file}><ImageIcon size={15} /> Auto from video</button><label className="secondary-upload-button"><input type="file" accept="image/*" onChange={handleThumbnailFile} /><Plus size={15} /> Upload Thumbnail</label></div>{upload.file && <label className="field thumbnail-range-field"><span>Choose a frame</span><input type="range" min="0" max={Math.max(upload.duration, 0.1)} step="0.1" value={Math.min(upload.thumbnailTime, Math.max(upload.duration, 0.1))} onChange={handleThumbTime} /></label>}</section>
        <section className="upload-step"><label className="mobile-field"><span><Type size={19} /> Video Title <b>*</b></span><em>{upload.title.length}/100</em><input maxLength={100} value={upload.title} onChange={(event) => setUpload((current) => ({ ...current, title: event.target.value }))} placeholder="Enter video title..." /></label></section>
        <section className="upload-step"><div className="upload-step-heading"><Clapperboard size={21} /><div><span>04 / VIDEO QUALITY</span><small>Only source-supported options are shown</small></div></div><div className="quality-grid">{qualityOptions(upload.videoHeight).map((option) => <button type="button" key={option.value} className={`${upload.quality === option.value ? 'quality-option active' : 'quality-option'}${option.supported ? '' : ' is-disabled'}`} disabled={!option.supported} onClick={() => setUpload((current) => ({ ...current, quality: option.value }))}>{upload.quality === option.value && <Check size={13} />}{option.label}</button>)}</div></section>
        <section className="upload-step"><label className="mobile-field"><span><Eye size={19} /> Visibility</span><select value={upload.visibility} onChange={(event) => setUpload((current) => ({ ...current, visibility: event.target.value }))}><option>Public</option><option>Unlisted</option><option>Private</option></select></label></section>
        <section className="upload-step"><label className="mobile-field"><span><Tags size={19} /> Category</span><select value={upload.category} onChange={(event) => setUpload((current) => ({ ...current, category: event.target.value }))}><option value="">Select Category</option>{categoryDraft.map((category) => <option key={category}>{category}</option>)}</select></label></section>
        <section className="upload-step comment-setting"><div><MessageSquare size={20} /><span>Allow Comments</span></div><button type="button" className={upload.allowComments ? 'switch active' : 'switch'} onClick={() => setUpload((current) => ({ ...current, allowComments: !current.allowComments }))} aria-pressed={upload.allowComments}><i /></button></section>
        {upload.error && <div className="form-error"><AlertCircle size={15} /> {upload.error}</div>}{upload.status && <div className="form-success"><Check size={15} /> {upload.status}</div>}{busy && <div className="upload-progress"><div><span>Publishing…</span><b>{upload.progress}%</b></div><progress max="100" value={upload.progress} /></div>}<button className="mobile-publish-button" type="submit" disabled={busy || !upload.file}><Rocket size={20} /> <span>{busy ? `Uploading ${upload.progress}%` : 'Upload Video'}</span><ArrowRight size={19} /></button>
      </form></section>
    </div>
    {!uploadOnly && <section className="admin-panel library-panel"><div className="panel-heading"><div><p className="overline">03 / your library</p><h2>Published reels</h2></div><span className="result-count">{videos.length} uploads</span></div>{videos.length ? <div className="admin-video-list">{videos.map((video) => <div className="admin-video-row" key={video.id}><img src={video.thumbnailUrl} alt="" /><div><strong>{video.title}</strong><span>{video.category} · {video.duration}</span></div><span className="published-status"><Check size={13} /> live</span><a href={video.videoUrl} target="_blank" rel="noreferrer" aria-label={`Open ${video.title}`}><ExternalLink size={15} /></a></div>)}</div> : <div className="admin-empty"><FileVideo size={23} /><p>Your published videos will appear here after the first upload.</p></div>}</section>}
    <canvas ref={canvasRef} className="hidden-canvas" />
    {uploadOnly && installHelpOpen && <InstallHelpModal onClose={() => setInstallHelpOpen(false)} onInstall={installPrompt ? requestInstall : undefined} />}
  </AdminShell>;
}

function AdminShell({ settings, user, onLogout, children }) {
  const uploadApp = window.location.pathname === '/admin/upload' || window.location.pathname === '/upload-app';
  return <div className={`admin-shell ${uploadApp ? 'upload-app-shell' : ''}`}><header className="admin-nav"><a className="brand-link" href="/"><Brand settings={settings} />{uploadApp && <span className="upload-admin-label">Admin</span>}</a><div className="admin-nav-right">{uploadApp && <Bell className="upload-notification" size={17} aria-label="Notifications" />}{user && <span className="admin-user"><UserRound size={14} /> {user.name || user.email}</span>}{onLogout && <button type="button" className="icon-button" onClick={onLogout} aria-label="Sign out"><LogOut size={17} /></button>}</div></header><main className="admin-main">{children}</main><footer className="admin-footer"><span>X iSTUDIO owner studio</span><span>Uploads are protected by owner sign-in and stored outside the app server.</span></footer></div>;
}

function AdminGate({ onAuthed, authMode, setAuthMode, ownerEmail }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const owner = String(ownerEmail || 'jidan72025@gmail.com');

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setError(''); setNotice('');
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    if (authMode === 'signup' && password !== confirmPassword) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    try {
      if (authMode === 'signup') {
        const response = await fetch('/api/auth/owner-signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password }) });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (payload.error === 'owner_account_exists') { setAuthMode('signin'); setNotice('Owner account already exists — please sign in.'); }
          else setError(payload.message || payload.error || 'Sign-up failed.');
          return;
        }
        if (payload.needsEmailConfirmation) { setNotice('Account created. Check your inbox for a confirmation link, then sign in.'); return; }
        await mirrorSessionCookie();
        onAuthed();
        return;
      }
      if (!supabaseConfigured) {
        setError('Google/email sign-in is not configured in this environment. Use the preview session button below.');
        return;
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) { setError(signInError.message === 'Invalid login credentials' ? 'Wrong email or password.' : signInError.message); return; }
      if (email.trim().toLowerCase() !== owner) { await supabase.auth.signOut(); setError(`Only ${owner} may sign in as owner.`); return; }
      await mirrorSessionCookie();
      onAuthed();
    } catch { setError('Sign-in could not be completed. Please try again.'); }
    finally { setBusy(false); }
  };

  const handleGoogle = async () => {
    setError('');
    if (!supabaseConfigured) { setError('Google sign-in is not configured in this environment. Use the preview session button below.'); return; }
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + '/admin', queryParams: { hd: 'gmail.com' } },
      });
      if (oauthError) setError(oauthError.message);
    } catch { setError('Google sign-in could not be started. Please try again.'); }
  };

  const handlePreview = async () => {
    setError(''); setBusy(true);
    try {
      const response = await fetch('/api/auth/preview-session');
      if (!response.ok) { setError('Preview session could not be started.'); return; }
      onAuthed();
    } catch { setError('Preview session could not be started.'); }
    finally { setBusy(false); }
  };

  return <div className="admin-gate">
    <div className="admin-gate-icon"><ShieldCheck size={25} /></div>
    <p className="overline">Owner access</p>
    <h1>Your private studio.</h1>
    <p>Sign in with the owner account ({owner}) to edit X iSTUDIO’s brand language, upload videos, and choose a frame for every thumbnail.</p>
    {authMode === null ? <>
      <button type="button" className="button button-dark" onClick={handleGoogle}><LogIn size={16} /> Continue with Google</button>
      <button type="button" className="button button-dark" onClick={() => setAuthMode('signin')}><LogIn size={16} /> Sign in with email</button>
      <button type="button" className="button button-dark" onClick={() => setAuthMode('signup')}><LogIn size={16} /> First time? Create owner account</button>
      <button type="button" className="text-button" onClick={handlePreview} disabled={busy}><LogIn size={15} /> Preview owner session (no email)</button>
      <a className="text-button" href="/">Back to the public site <ArrowUpRight size={15} /></a>
    </> : <form onSubmit={handlePasswordSubmit} className="admin-auth-form">
      <label className="field"><span>Email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={owner} autoComplete="email" /></label>
      <label className="field"><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} /></label>
      {authMode === 'signup' && <label className="field"><span>Confirm password</span><input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repeat your password" autoComplete="new-password" /></label>}
      {error && <div className="form-error"><AlertCircle size={15} /> {error}</div>}
      {notice && <div className="form-success"><Check size={15} /> {notice}</div>}
      <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Working…' : authMode === 'signup' ? 'Create owner account' : 'Sign in'}</button>
      <button type="button" className="text-button" onClick={() => { setAuthMode(null); setError(''); setNotice(''); }}>Back to all sign-in options</button>
    </form>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
