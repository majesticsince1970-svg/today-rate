import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import Header from './components/Header';
import MobileBottomNav from './components/MobileBottomNav';
import PosterUploadPanel from './components/PosterUploadPanel';
import OrnamentManager from './components/OrnamentManager';
import ShopOrnamentPanel from './components/ShopOrnamentPanel';
import ThemeAndBrandPanel from './components/ThemeAndBrandPanel';
import LivePreviewStudio from './components/LivePreviewStudio';
import ExportCenter from './components/ExportCenter';
import RateHistoryPanel from './components/RateHistoryPanel';
import SettingsDrawer from './components/SettingsDrawer';

import {
  COLOR_THEMES,
  DEFAULT_BRAND_LOGO_URL,
  DEFAULT_RATE_DATA,
  SAMPLE_ORNAMENTS,
  VIDEO_FORMATS,
  getDailyTheme,
} from './constants/themes';
import { getAppConfig, saveAppConfig, refreshServerGeminiStatus } from './services/configStore';
import { isGeminiConfigured } from './services/geminiService';
import { generateStudioStagedOrnament } from './services/geminiStudioStaging';
import {
  cacheStagedOrnamentImage,
  deleteDailyRate,
  deleteOrnament,
  fetchBrandAssets,
  fetchDailyRates,
  fetchOrnaments,
  fetchSavedClip,
  fetchStudioPhotos,
  getCachedStagedUrl,
  stagedThemeKey,
  isSupabaseConfigured,
  removeBackgroundAudio,
  saveClip,
  saveDailyRate,
  uploadBackgroundAudio,
  uploadBrandLogo,
  uploadOrnamentFile,
} from './services/supabaseService';
import { fetchShopOrnaments } from './services/shopifyService';
import { pickDailyOrnament } from './utils/formatters';
import { rateProblem } from './utils/rateCheck';
import { approxPriceToday, pickShopItemForDay } from './utils/shopPricing';
import { loadImageForCanvas } from './utils/imageProcessing';
import { exportStaticPoster, exportVideo, triggerFileDownload } from './engine/videoExporter';
import { makeStoryFrame } from './engine/videoRenderer';
import { generateOrnamentClip } from './services/ornamentVideo';

export default function App() {
  const [activeTab, setActiveTab] = useState('studio');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [config, setConfig] = useState(() => getAppConfig());

  // Find out whether the server holds a Gemini key, so AI works on phones with no key pasted.
  useEffect(() => {
    refreshServerGeminiStatus().then(() => setConfig(getAppConfig()));
  }, []);
  const [activeTheme, setActiveTheme] = useState(() => getDailyTheme()); // auto colour of the day
  const [rateData, setRateData] = useState(DEFAULT_RATE_DATA);

  const [ornaments, setOrnaments] = useState(SAMPLE_ORNAMENTS);
  const [selectedOrnament, setSelectedOrnament] = useState(SAMPLE_ORNAMENTS[0]);
  const [stagedStudioUrl, setStagedStudioUrl] = useState('');
  const [stagingStudio, setStagingStudio] = useState(false);
  const [stagingFailed, setStagingFailed] = useState(false);
  const [autoStageOnSelect, setAutoStageOnSelect] = useState(true);

  const [autoPickRandom, setAutoPickRandom] = useState(() => getAppConfig().autoPickRandom);
  const [shuffleSalt, setShuffleSalt] = useState(0);
  const [uploadingOrnaments, setUploadingOrnaments] = useState(false);

  // Ornaments from the Majestic website (Shopify), with their price at today's rate
  const [ornamentSource, setOrnamentSource] = useState(() => getAppConfig().ornamentSource);
  const [shop, setShop] = useState({ items: [], websiteRate: 0, loading: true, error: '' });
  const [shopBrand, setShopBrand] = useState(() => getAppConfig().shopBrand);
  const [shopSkip, setShopSkip] = useState(0);
  const [showItemPrice, setShowItemPrice] = useState(() => getAppConfig().showItemPrice);
  const [studioPhotosReady, setStudioPhotosReady] = useState(false);
  const sourceRef = useRef(ornamentSource);
  sourceRef.current = ornamentSource;

  const [brandAssets, setBrandAssets] = useState({
    logoUrl: DEFAULT_BRAND_LOGO_URL,
    audioUrl: '',
    audioName: '',
  });
  const [uploadingBrand, setUploadingBrand] = useState(false);

  const [rateHistory, setRateHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [savingRate, setSavingRate] = useState(false);

  // Loaded HTMLImageElements for crisp HTML5 Canvas rendering (zero client-side flood-fill cutouts!)
  const [loadedRawOrnament, setLoadedRawOrnament] = useState(null);
  const [loadedStagedOrnament, setLoadedStagedOrnament] = useState(null);
  const [loadedLogoImg, setLoadedLogoImg] = useState(null);

  // Gemini video of the ornament turning; belongs to one studio photo
  const [clip, setClip] = useState(null); // { photoUrl, blob, url }
  const [aiOrnamentVideo, setAiOrnamentVideo] = useState(() => getAppConfig().aiOrnamentVideo);
  const [exportStatus, setExportStatus] = useState('');

  // Export state (1 poster + story video + TV video)
  const [posterFormat, setPosterFormat] = useState('png');
  const [generatedAssets, setGeneratedAssets] = useState({
    poster: null,
    reel: null,
    landscape: null,
  });
  const [generating, setGenerating] = useState(false);
  const [activeGeneratingIds, setActiveGeneratingIds] = useState([]);
  const [progressMap, setProgressMap] = useState({
    poster: 0,
    reel: 0,
    landscape: 0,
  });

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const stagingRequestIdRef = useRef(0);
  const shownPhotoKeyRef = useRef(''); // ornament + colour now on the poster

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4600);
  }, []);

  const supabaseConnected = useMemo(() => isSupabaseConfigured(), [config]);
  const geminiConnected = useMemo(() => isGeminiConfigured(), [config]);

  const loadWorkspaceData = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const [ornRes, brandRes, historyRes] = await Promise.all([
        fetchOrnaments(),
        fetchBrandAssets(),
        fetchDailyRates(),
        fetchStudioPhotos(),
      ]);
      setStudioPhotosReady(true);
      setOrnaments(ornRes.items);
      setBrandAssets(brandRes);
      setRateHistory(historyRes);

      if (sourceRef.current === 'mine' && ornRes.items.length > 0) {
        setSelectedOrnament((prev) => {
          if (autoPickRandom) {
            return pickDailyOrnament(ornRes.items, rateData.date, shuffleSalt) || ornRes.items[0];
          }
          const stillExists = ornRes.items.find((o) => o.id === prev?.id);
          return stillExists || ornRes.items[0];
        });
      }
    } catch (err) {
      notify(err.message || 'Could not sync with Supabase.', 'error');
    } finally {
      setLoadingHistory(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (ornamentSource !== 'mine' || !autoPickRandom || ornaments.length === 0) return;
    const picked = pickDailyOrnament(ornaments, rateData.date, shuffleSalt);
    if (picked) {
      setSelectedOrnament(picked);
    }
  }, [ornamentSource, autoPickRandom, ornaments, rateData.date, shuffleSalt]);

  const loadShop = useCallback(async () => {
    setShop((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const { items, websiteRate } = await fetchShopOrnaments();
      setShop({ items, websiteRate, loading: false, error: '' });
    } catch (err) {
      setShop({ items: [], websiteRate: 0, loading: false, error: err.message });
    }
  }, []);

  useEffect(() => {
    loadShop();
  }, [loadShop]);

  // One list: website ornaments + the photos uploaded in this app
  const allItems = useMemo(
    () => [
      ...shop.items,
      ...ornaments
        .filter((o) => !o.isSample)
        .map((o) => ({ ...o, title: o.name, brand: 'mine', thumb_url: o.staged_url || o.image_url })),
    ],
    [shop.items, ornaments]
  );

  // One new piece per day from that list ("Next piece" moves on to the following one)
  const poolKey = `${shop.loading || !studioPhotosReady}|${allItems.length}`;
  useEffect(() => {
    if (ornamentSource !== 'shop' || shop.loading || !studioPhotosReady) return;
    const pool = allItems.filter((i) => shopBrand === 'all' || i.brand === shopBrand);
    const picked = pickShopItemForDay(pool, new Date(), shopSkip);
    if (picked) setSelectedOrnament(picked);
    // poolKey, not allItems: saving a studio photo must not undo a piece chosen by hand
  }, [ornamentSource, poolKey, shopBrand, shopSkip]); // eslint-disable-line react-hooks/exhaustive-deps

  // Name, weight and approximate price printed small on the poster and videos
  const posterRateData = useMemo(() => {
    if (!showItemPrice || !selectedOrnament?.isShop) return rateData;
    const { price, weight } = approxPriceToday(selectedOrnament, rateData.rate_9k_1g, shop.websiteRate);
    return { ...rateData, item: { name: selectedOrnament.name, category: selectedOrnament.category, code: selectedOrnament.code, price, weight } };
  }, [rateData, selectedOrnament, showItemPrice, shop.websiteRate]);

  // Run Gemini AI Studio Product Photography Staging & Cache into Supabase Storage (ornament_gallery.staged_url)
  const runStudioStaging = useCallback(
    async (ornament, theme, { forceRegenerate = false } = {}) => {
      if (!ornament) return;

      // 1. Check cached staged_url first unless user explicitly requested Regenerate
      if (!forceRegenerate) {
        const cached = getCachedStagedUrl(ornament, theme.id);
        if (cached) {
          setStagedStudioUrl(cached);
          return;
        }
      }

      if (!isGeminiConfigured()) {
        if (forceRegenerate) {
          notify('Add your VITE_GEMINI_API_KEY in Settings to generate AI Studio backdrops.', 'warning');
          setSettingsOpen(true);
        }
        return;
      }

      const reqId = ++stagingRequestIdRef.current;
      const photoKey = `${ornament.id}::${theme.id}`;
      const stillShown = () => shownPhotoKeyRef.current === photoKey;
      setStagingStudio(true);
      setStagingFailed(false);

      try {
        const result = await generateStudioStagedOrnament(ornament, theme);

        // Show it only if this ornament is still on the poster; save it either way
        if (stillShown()) setStagedStudioUrl(result.dataUrl);

        const persistedUrl = await cacheStagedOrnamentImage(
          ornament,
          result.blob,
          result.dataUrl,
          theme.id
        );

        if (stillShown()) setStagedStudioUrl(persistedUrl);

        // Update ornament record in state so cached staged_url is reused instantly for the poster and both videos
        setOrnaments((prev) =>
          prev.map((o) =>
            o.id === ornament.id
              ? { ...o, staged_url: persistedUrl, staged_theme_id: stagedThemeKey(theme.id) }
              : o
          )
        );
        setSelectedOrnament((prev) =>
          prev && prev.id === ornament.id
            ? { ...prev, staged_url: persistedUrl, staged_theme_id: stagedThemeKey(theme.id) }
            : prev
        );

        if (result.designWarning) {
          notify(`Please check the photo before posting. ${result.designWarning}`, 'warning');
        } else {
          notify(`Studio photo of "${ornament.name}" is ready. The design matches the original.`, 'success');
        }
      } catch (err) {
        if (reqId === stagingRequestIdRef.current) {
          setStagingFailed(true);
          notify(err.message || 'AI Studio staging failed.', 'error');
        }
      } finally {
        if (reqId === stagingRequestIdRef.current) {
          setStagingStudio(false);
        }
      }
    },
    [notify]
  );

  // Sync cached staged URL when selected ornament or theme changes
  useEffect(() => {
    shownPhotoKeyRef.current = selectedOrnament ? `${selectedOrnament.id}::${activeTheme.id}` : '';
    if (!selectedOrnament) {
      setStagedStudioUrl('');
      return undefined;
    }
    const cached = getCachedStagedUrl(selectedOrnament, activeTheme.id);
    setStagedStudioUrl(cached || '');

    // The piece on the poster gets its studio photo by itself. The short wait means quickly
    // tapping through pieces does not pay Gemini for each one.
    if (cached || ornamentSource !== 'shop' || selectedOrnament.isSample || !studioPhotosReady || !geminiConnected || !autoStageOnSelect) {
      return undefined;
    }
    const timer = setTimeout(() => runStudioStaging(selectedOrnament, activeTheme), 2500);
    return () => clearTimeout(timer);
  }, [selectedOrnament?.id, activeTheme.id, ornamentSource, studioPhotosReady, geminiConnected, autoStageOnSelect]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load raw ornament image
  useEffect(() => {
    let cancelled = false;
    setLoadedRawOrnament(null); // never show the last photo with the new ornament's price
    const url = selectedOrnament?.image_url || '';
    if (!url) {
      setLoadedRawOrnament(null);
      return undefined;
    }
    loadImageForCanvas(url)
      .then((img) => {
        if (!cancelled) setLoadedRawOrnament(img);
      })
      .catch(() => {
        if (!cancelled) setLoadedRawOrnament(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedOrnament?.image_url]);

  // Load cached/generated AI Studio-staged photograph
  useEffect(() => {
    let cancelled = false;
    setLoadedStagedOrnament(null);
    if (!stagedStudioUrl) {
      setLoadedStagedOrnament(null);
      return undefined;
    }
    loadImageForCanvas(stagedStudioUrl)
      .then((img) => {
        if (!cancelled) setLoadedStagedOrnament(img);
      })
      .catch(() => {
        if (!cancelled) setLoadedStagedOrnament(null);
      });
    return () => {
      cancelled = true;
    };
  }, [stagedStudioUrl]);

  // Load permanent Majestic Jewellers Logo PNG
  useEffect(() => {
    let cancelled = false;
    if (!brandAssets.logoUrl) {
      setLoadedLogoImg(null);
      return undefined;
    }
    loadImageForCanvas(brandAssets.logoUrl)
      .then((img) => {
        if (!cancelled) setLoadedLogoImg(img);
      })
      .catch(() => {
        if (!cancelled) setLoadedLogoImg(null);
      });
    return () => {
      cancelled = true;
    };
  }, [brandAssets.logoUrl]);

  // Shared cached studio image feeds BOTH the poster and both videos with zero re-API calls
  const isAiStaged = Boolean(loadedStagedOrnament);
  const activeOrnamentImage = isAiStaged ? loadedStagedOrnament : loadedRawOrnament;

  // Theme switch handler: enforce 100% color match by loading cached studio image for the new theme
  // or auto-staging the ornament onto the new theme's matching velvet color!
  const handleSelectTheme = (nextTheme) => {
    setActiveTheme(nextTheme);
    if (!selectedOrnament) return;
    const cached = getCachedStagedUrl(selectedOrnament, nextTheme.id);
    if (cached) {
      setStagedStudioUrl(cached);
    } else {
      setStagedStudioUrl('');
      if (autoStageOnSelect && !selectedOrnament.isSample && ornamentSource === 'mine' && geminiConnected) {
        runStudioStaging(selectedOrnament, nextTheme, { forceRegenerate: false });
      }
    }
  };

  // Selecting an ornament from the Ornament Folder
  const handleSelectOrnament = (item, switchToStudioToast = false) => {
    setSelectedOrnament(item);
    const cached = getCachedStagedUrl(item, activeTheme.id);
    if (cached) {
      setStagedStudioUrl(cached);
      if (switchToStudioToast) {
        notify(`Loaded cached studio backdrop for "${item.name}".`, 'success');
      }
      return;
    }

    setStagedStudioUrl('');
    // Auto-stage real uploaded ornaments when Auto-Stage is ON and Gemini key is configured
    if (autoStageOnSelect && !item.isSample && geminiConnected) {
      runStudioStaging(item, activeTheme, { forceRegenerate: false });
    } else if (switchToStudioToast) {
      notify(`Selected "${item.name}". Click "Generate Studio Backdrop" to stage on velvet.`, 'info');
    }
  };

  const handleSelectSource = (source) => {
    setOrnamentSource(source);
    saveAppConfig({ ornamentSource: source });
    if (source === 'mine' && ornaments.length) handleSelectOrnament(ornaments[0]);
  };

  // Handlers: Ornaments Bulk Upload
  const handleBulkUploadOrnaments = async (files, category) => {
    setUploadingOrnaments(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const item = await uploadOrnamentFile(file, { category });
        uploaded.push(item);
      }
      const { items } = await fetchOrnaments();
      setOrnaments(items);
      if (uploaded[0]) {
        setSelectedOrnament(uploaded[0]);
        setStagedStudioUrl('');
        notify(
          `Uploaded ${uploaded.length} ornament${uploaded.length > 1 ? 's' : ''} to ${
            supabaseConnected ? 'Supabase Storage' : 'Local Folder'
          }!`,
          'success'
        );
        if (autoStageOnSelect && geminiConnected) {
          runStudioStaging(uploaded[0], activeTheme, { forceRegenerate: false });
        }
      }
    } catch (err) {
      notify(err.message || 'Ornament upload failed.', 'error');
    } finally {
      setUploadingOrnaments(false);
    }
  };

  const handleDeleteOrnament = async (ornament) => {
    try {
      await deleteOrnament(ornament);
      const { items } = await fetchOrnaments();
      setOrnaments(items);
      if (selectedOrnament?.id === ornament.id) {
        setSelectedOrnament(items[0] || null);
        setStagedStudioUrl('');
      }
      notify(`Deleted "${ornament.name}".`, 'info');
    } catch (err) {
      notify(err.message || 'Delete failed.', 'error');
    }
  };

  const handleToggleAutoPick = (enabled) => {
    setAutoPickRandom(enabled);
    saveAppConfig({ autoPickRandom: enabled });
    if (enabled) notify('Auto-Pick Daily Random Ornament enabled.', 'info');
  };

  const handleShuffleNow = () => {
    if (ornaments.length <= 1) return;
    const nextSalt = shuffleSalt + 1;
    setShuffleSalt(nextSalt);
    const picked = pickDailyOrnament(ornaments, rateData.date, nextSalt);
    if (picked) {
      handleSelectOrnament(picked, true);
    }
  };

  // Handlers: Brand Logo & Audio Jingle
  const handleUploadLogo = async (file) => {
    setUploadingBrand(true);
    try {
      const logoUrl = await uploadBrandLogo(file);
      setBrandAssets((prev) => ({ ...prev, logoUrl }));
      notify('Majestic Jewellers logo updated!', 'success');
    } catch (err) {
      notify(err.message || 'Logo upload failed.', 'error');
    } finally {
      setUploadingBrand(false);
    }
  };

  const handleUploadAudio = async (file) => {
    setUploadingBrand(true);
    try {
      const { audioUrl, audioName } = await uploadBackgroundAudio(file);
      setBrandAssets((prev) => ({ ...prev, audioUrl, audioName }));
      notify(`Jingle "${audioName}" attached to both videos!`, 'success');
    } catch (err) {
      notify(err.message || 'Audio upload failed.', 'error');
    } finally {
      setUploadingBrand(false);
    }
  };

  const handleRemoveAudio = async () => {
    await removeBackgroundAudio();
    setBrandAssets((prev) => ({ ...prev, audioUrl: '', audioName: '' }));
    notify('Background audio jingle removed.', 'info');
  };

  // Handlers: Daily Rate History
  const handleSaveRate = async () => {
    setSavingRate(true);
    try {
      await saveDailyRate(rateData);
      const updated = await fetchDailyRates();
      setRateHistory(updated);
      notify(
        `Saved ${rateData.date} rates to ${supabaseConnected ? 'Supabase' : 'Local History'}!`,
        'success'
      );
    } catch (err) {
      notify(err.message || 'Could not save rate.', 'error');
    } finally {
      setSavingRate(false);
    }
  };

  const handleLoadRateFromHistory = (row) => {
    setRateData({
      date: row.rate_date,
      rate_22k_1g: Number(row.rate_22k_1g),
      rate_22k_8g: Number(row.rate_22k_8g),
      rate_18k_1g: Number(row.rate_18k_1g),
      rate_9k_1g: Number(row.rate_9k_1g),
      change_1g: Number(row.change_1g),
      trend: row.trend || 'UNCHANGED',
      customMalayalamText: '',
    });
    setActiveTab('studio');
    notify(`Loaded ${row.rate_date} into the Daily Studio.`, 'info');
  };

  const handleDeleteRateHistory = async (id) => {
    try {
      await deleteDailyRate(id);
      setRateHistory((prev) => prev.filter((r) => r.id !== id));
      notify('Deleted rate history entry.', 'info');
    } catch (err) {
      notify(err.message || 'Could not delete rate.', 'error');
    }
  };

  // Handlers: Module D — 1 Luxury Static Poster + 3 Simultaneous 10-Second Cinematic Videos
  const revokeOldUrl = (asset) => {
    if (asset?.url && asset.url.startsWith('blob:')) {
      URL.revokeObjectURL(asset.url);
    }
  };

  const renderPosterNow = async () => {
    setActiveGeneratingIds(['poster']);
    setProgressMap((p) => ({ ...p, poster: 45 }));
    const poster = await exportStaticPoster({
      theme: activeTheme,
      rateData: posterRateData,
      ornamentImage: activeOrnamentImage,
      logoImage: loadedLogoImg,
      isAiStaged,
      format: posterFormat,
    });
    setGeneratedAssets((prev) => {
      revokeOldUrl(prev.poster);
      return { ...prev, poster };
    });
    setProgressMap((p) => ({ ...p, poster: 100 }));
    return poster;
  };

  // The turning-ornament video for the photo on the poster: from this visit, from storage, or
  // newly made by Gemini. Returns null (the still photo is used) when it cannot be had.
  const getOrnamentClip = async () => {
    if (!aiOrnamentVideo || !isAiStaged || !stagedStudioUrl) return null;
    const photoUrl = stagedStudioUrl;
    if (clip?.photoUrl === photoUrl) return clip.blob;
    try {
      setExportStatus('Looking for the ornament video...');
      let blob = await fetchSavedClip(photoUrl).catch(() => null);
      if (!blob) {
        setExportStatus('Gemini is filming the ornament. This takes 1-3 minutes, keep this page open.');
        blob = await generateOrnamentClip(photoUrl, activeTheme);
        saveClip(photoUrl, blob).catch((err) => console.warn('[ornament video]', err));
      }
      setClip({ photoUrl, blob, url: URL.createObjectURL(blob) });
      return blob;
    } catch (err) {
      notify(`The studio photo is used in the video instead. ${err.message}`, 'warning');
      return null;
    }
  };

  const renderVideoNow = async (formatSpec, clipBlob) => {
    setActiveGeneratingIds([formatSpec.id]);
    setExportStatus(`Making the ${formatSpec.name}...`);
    const video = await exportVideo({
      formatSpec,
      theme: activeTheme,
      rateData: posterRateData,
      frame: makeStoryFrame(activeOrnamentImage, activeTheme),
      clipBlob,
      logoImage: loadedLogoImg,
      fps: config.exportFps || 30,
      audioUrl: brandAssets.audioUrl,
      onProgress: (pct) => setProgressMap((p) => ({ ...p, [formatSpec.id]: pct })),
    });
    setGeneratedAssets((prev) => {
      revokeOldUrl(prev[formatSpec.id]);
      return { ...prev, [formatSpec.id]: video };
    });
  };

  // ids: 'poster', 'reel', 'landscape'
  const generateAssets = async (ids) => {
    if (generating) return;
    if (!activeOrnamentImage) {
      notify('Please wait until the ornament photo has loaded.', 'warning');
      return;
    }
    setGenerating(true);
    setProgressMap((p) => ({ ...p, ...Object.fromEntries(ids.map((id) => [id, 0])) }));
    try {
      if (ids.includes('poster')) await renderPosterNow();
      const formats = VIDEO_FORMATS.filter((f) => ids.includes(f.id));
      if (formats.length) {
        setActiveGeneratingIds([]);
        const clipBlob = await getOrnamentClip();
        for (const formatSpec of formats) await renderVideoNow(formatSpec, clipBlob);
      }
      notify('Ready to download.', 'success');
    } catch (err) {
      notify(err.message || 'Could not make the files.', 'error');
    } finally {
      setActiveGeneratingIds([]);
      setExportStatus('');
      setGenerating(false);
    }
  };

  const handleGenerateAllAssets = () => generateAssets(['poster', ...VIDEO_FORMATS.map((f) => f.id)]);
  const handleGenerateSingleAsset = (id) => generateAssets([id]);

  // Morning routine: once the association poster is read, the poster and both videos are made
  // without another tap - unless the figures look misread.
  const [autoMake, setAutoMake] = useState(false);
  const handleRatesRead = (rates) => {
    const problem = rateProblem(rates, rateHistory[0]);
    if (problem) {
      notify(`Please check the rates, then press "Make all files". ${problem}`, 'warning');
      return;
    }
    notify('Rates read. The poster and videos are now being made.', 'success');
    setAutoMake(true);
  };
  useEffect(() => {
    if (!autoMake || generating || stagingStudio || !activeOrnamentImage) return;
    if (!isAiStaged && geminiConnected && autoStageOnSelect && !stagingFailed) return; // photo still coming
    setAutoMake(false);
    handleGenerateAllAssets();
  }, [autoMake, generating, stagingStudio, activeOrnamentImage, isAiStaged, stagingFailed]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDownloadAll = () => {
    const list = [
      generatedAssets.poster,
      generatedAssets.reel,
      generatedAssets.landscape,
    ].filter(Boolean);

    list.forEach((asset, index) => {
      setTimeout(() => {
        triggerFileDownload(asset.url, asset.filename);
      }, index * 320);
    });
    notify(`Downloading ${list.length} assets...`, 'success');
  };

  const generatedCount = Object.values(generatedAssets).filter(Boolean).length;

  const sourceTabs = (
    <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/30 p-1.5">
      {[
        ['shop', 'All ornaments'],
        ['mine', 'Upload my photos'],
      ].map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={ornamentSource === id}
          onClick={() => handleSelectSource(id)}
          className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
            ornamentSource === id ? 'gold-btn' : 'text-stone-300 hover:bg-white/5'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const shopPanel = (
    <ShopOrnamentPanel
      items={allItems}
      loading={shop.loading}
      error={shop.error}
      onRetry={loadShop}
      rate9k={rateData.rate_9k_1g}
      websiteRate={shop.websiteRate}
      brand={shopBrand}
      onBrandChange={(b) => {
        setShopBrand(b);
        saveAppConfig({ shopBrand: b });
      }}
      selectedOrnament={selectedOrnament}
      onSelect={setSelectedOrnament}
      onShuffle={() => setShopSkip((n) => n + 1)}
      showPrice={showItemPrice}
      onToggleShowPrice={(on) => {
        setShowItemPrice(on);
        saveAppConfig({ showItemPrice: on });
      }}
      autoStage={autoStageOnSelect}
      onToggleAutoStage={setAutoStageOnSelect}
      stagingStudio={stagingStudio}
      hasStudioPhoto={Boolean(stagedStudioUrl)}
      onGenerate={() => runStudioStaging(selectedOrnament, activeTheme, { forceRegenerate: true })}
    />
  );

  return (
    <div className="min-h-screen bg-[#090A0D] pb-24 text-stone-100 md:pb-10">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        supabaseConnected={supabaseConnected}
        geminiConnected={geminiConnected}
        onOpenSettings={() => setSettingsOpen(true)}
        ornamentCount={ornaments.length}
        generatedCount={generatedCount}
      />

      <main className="mx-auto max-w-[1640px] px-3 py-4 sm:px-5 lg:px-6 lg:py-6">
        {activeTab === 'studio' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="space-y-5 xl:col-span-5">
                <PosterUploadPanel
                  rateData={rateData}
                  setRateData={setRateData}
                  onSaveRate={handleSaveRate}
                  savingRate={savingRate}
                  geminiConnected={geminiConnected}
                  onOpenSettings={() => setSettingsOpen(true)}
                  notify={notify}
                  onRatesRead={handleRatesRead}
                />

                <ThemeAndBrandPanel
                  activeTheme={activeTheme}
                  setActiveTheme={handleSelectTheme}
                  dailyTheme={getDailyTheme()}
                  brandAssets={brandAssets}
                  onUploadLogo={handleUploadLogo}
                  onUploadAudio={handleUploadAudio}
                  onRemoveAudio={handleRemoveAudio}
                  uploadingBrand={uploadingBrand}
                />

                {sourceTabs}
{ornamentSource === 'shop' ? shopPanel : (
<OrnamentManager
                  ornaments={ornaments}
                  selectedOrnament={selectedOrnament}
                  onSelectOrnament={(item) => handleSelectOrnament(item, false)}
                  onBulkUpload={handleBulkUploadOrnaments}
                  onDeleteOrnament={handleDeleteOrnament}
                  uploadingOrnaments={uploadingOrnaments}
                  autoPickRandom={autoPickRandom}
                  onToggleAutoPick={handleToggleAutoPick}
                  onShuffleNow={handleShuffleNow}
                  activeTheme={activeTheme}
                  stagedStudioUrl={stagedStudioUrl}
                  stagingStudio={stagingStudio}
                  autoStageOnSelect={autoStageOnSelect}
                  onToggleAutoStage={setAutoStageOnSelect}
                  onGenerateStudioBackdrop={() =>
                    runStudioStaging(selectedOrnament, activeTheme, { forceRegenerate: true })
                  }
                  onResetToOriginal={() => setStagedStudioUrl('')}
                  compact
                />
)}
              </div>

              <div className="space-y-5 xl:col-span-7">
                <div className="space-y-5 xl:sticky xl:top-20">
                  <LivePreviewStudio
                    theme={activeTheme}
                    rateData={posterRateData}
                    ornamentImage={activeOrnamentImage}
                    logoImage={loadedLogoImg}
                    isAiStaged={isAiStaged}
                    stagingStudio={stagingStudio}
                    audioUrl={brandAssets.audioUrl}
                    clipUrl={clip && clip.photoUrl === stagedStudioUrl ? clip.url : ''}
                  />

                  <ExportCenter
                    generatedAssets={generatedAssets}
                    generating={generating}
                    progressMap={progressMap}
                    activeGeneratingIds={activeGeneratingIds}
                    posterFormat={posterFormat}
                    setPosterFormat={setPosterFormat}
                    status={exportStatus}
                    aiOrnamentVideo={aiOrnamentVideo}
                    onToggleAiOrnamentVideo={(on) => {
                      setAiOrnamentVideo(on);
                      saveAppConfig({ aiOrnamentVideo: on });
                    }}
                    hasAudio={Boolean(brandAssets.audioUrl)}
                    onGenerateAll={handleGenerateAllAssets}
                    onGenerateSingle={handleGenerateSingleAsset}
                    onDownloadAll={handleDownloadAll}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ornaments' && (
          <div className="space-y-4">{sourceTabs}{ornamentSource === 'shop' ? shopPanel : (
<OrnamentManager
            ornaments={ornaments}
            selectedOrnament={selectedOrnament}
            onSelectOrnament={(item) => handleSelectOrnament(item, true)}
            onBulkUpload={handleBulkUploadOrnaments}
            onDeleteOrnament={handleDeleteOrnament}
            uploadingOrnaments={uploadingOrnaments}
            autoPickRandom={autoPickRandom}
            onToggleAutoPick={handleToggleAutoPick}
            onShuffleNow={handleShuffleNow}
            activeTheme={activeTheme}
            stagedStudioUrl={stagedStudioUrl}
            stagingStudio={stagingStudio}
            autoStageOnSelect={autoStageOnSelect}
            onToggleAutoStage={setAutoStageOnSelect}
            onGenerateStudioBackdrop={() =>
              runStudioStaging(selectedOrnament, activeTheme, { forceRegenerate: true })
            }
            onResetToOriginal={() => setStagedStudioUrl('')}
          />
)}</div>
        )}

        {activeTab === 'exports' && (
          <div className="space-y-5">
            <ExportCenter
              generatedAssets={generatedAssets}
              generating={generating}
              progressMap={progressMap}
              activeGeneratingIds={activeGeneratingIds}
              posterFormat={posterFormat}
              setPosterFormat={setPosterFormat}
              status={exportStatus}
              aiOrnamentVideo={aiOrnamentVideo}
              onToggleAiOrnamentVideo={(on) => {
                setAiOrnamentVideo(on);
                saveAppConfig({ aiOrnamentVideo: on });
              }}
              hasAudio={Boolean(brandAssets.audioUrl)}
              onGenerateAll={handleGenerateAllAssets}
              onGenerateSingle={handleGenerateSingleAsset}
              onDownloadAll={handleDownloadAll}
            />
            <LivePreviewStudio
              theme={activeTheme}
              rateData={posterRateData}
              ornamentImage={activeOrnamentImage}
              logoImage={loadedLogoImg}
              isAiStaged={isAiStaged}
              stagingStudio={stagingStudio}
              audioUrl={brandAssets.audioUrl}
              clipUrl={clip && clip.photoUrl === stagedStudioUrl ? clip.url : ''}
            />
          </div>
        )}

        {activeTab === 'history' && (
          <RateHistoryPanel
            rates={rateHistory}
            loading={loadingHistory}
            onRefresh={loadWorkspaceData}
            onLoadRate={handleLoadRateFromHistory}
            onDeleteRate={handleDeleteRateHistory}
          />
        )}
      </main>

      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        generatedCount={generatedCount}
      />

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onConfigSaved={(updated) => {
          setConfig(updated);
          notify('Studio settings saved!', 'success');
        }}
        brandAssets={brandAssets}
        onUploadLogo={handleUploadLogo}
        onUploadAudio={handleUploadAudio}
        onRemoveAudio={handleRemoveAudio}
        uploadingBrand={uploadingBrand}
      />

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex w-[92%] max-w-md -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-gold-400/30 bg-[#14161D]/95 px-4 py-3 text-xs font-semibold text-stone-100 shadow-2xl backdrop-blur-xl md:bottom-6 md:left-auto md:right-6 md:translate-x-0">
          {toast.type === 'success' && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          {(toast.type === 'info' || toast.type === 'warning') && (
            <Info className="h-4 w-4 shrink-0 text-gold-300" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-stone-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
