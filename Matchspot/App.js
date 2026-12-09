import React, { useState, useEffect, useRef } from 'react';
import {
  FlatList, Image, Linking, View, Text, Pressable, ScrollView, TextInput, StatusBar, Platform, SafeAreaView,
} from 'react-native';
import * as Location from 'expo-location';
import Svg, { Rect, Path, Circle, Text as SvgText } from 'react-native-svg';
import MapPreview from './MapPreview';
import { currencies, preferenceLabel } from './currency';
import { uniqueRecentAreas, useProfile } from './profile';
import { categories as CATS, radii, findAreas, describePoint, findPlaces, findSavedPlace, enrichPlace, validCoordinate, formatDistance } from './nearby';

// ---------------- THEME ----------------
const C = {
  bg: '#F4F6F8', ink: '#0F1B2D', mute: '#4A5668', line: '#D5DCE4', white: '#fff',
  accent: '#0E7C66', accentDark: '#0B6652', tint: '#E3F3EE', track: '#DDE3EA',
};

// ---------------- DATA ----------------
const QUESTIONS = [
  { id: 'budget', multi: false, title: "What's your usual budget?", hint: 'Per person, per visit.', options: [
    { id: 'b1', priceLevel: 1, label: 'Budget-friendly', desc: 'I like to keep it cheap' },
    { id: 'b2', priceLevel: 2, label: 'Moderate', desc: 'Fair prices are fine' },
    { id: 'b3', priceLevel: 3, label: 'Treat myself', desc: 'Quality matters more than price' },
    { id: 'b4', label: 'It depends', desc: 'Depends on the occasion' }] },
  { id: 'vibe', multi: true, title: 'What atmosphere do you enjoy?', hint: 'Select all that apply.', options: [
    { id: 'v1', label: 'Quiet and calm' }, { id: 'v2', label: 'Lively and social' }, { id: 'v3', label: 'Cozy and warm' },
    { id: 'v4', label: 'Modern and trendy' }, { id: 'v5', label: 'Outdoors and fresh air' }, { id: 'v6', label: 'Local hidden gems' }] },
  { id: 'company', multi: true, title: 'Who do you usually go with?', hint: 'Select all that apply.', options: [
    { id: 'c1', label: 'Just me' }, { id: 'c2', label: 'With a partner' }, { id: 'c3', label: 'With friends' },
    { id: 'c4', label: 'With family or kids' }, { id: 'c5', label: 'With coworkers' }] },
  { id: 'musts', multi: true, title: 'Any must-haves?', hint: 'Select the features you care about.', options: [
    { id: 'm1', label: 'Free Wi-Fi' }, { id: 'm2', label: 'Outdoor seating' }, { id: 'm3', label: 'Pet-friendly' },
    { id: 'm4', label: 'Vegan or vegetarian options' }, { id: 'm5', label: 'Wheelchair accessible' }, { id: 'm6', label: 'Open late' }] },
  { id: 'priority', multi: true, title: 'What matters when you choose a place?', hint: 'Select all that apply.', options: [
    { id: 'p1', label: 'Top ratings', desc: 'Other people loved it' },
    { id: 'p2', label: 'Low prices', desc: 'Good value for money' },
    { id: 'p3', label: 'Short distance', desc: 'Close to where I am' },
    { id: 'p4', label: 'The right atmosphere', desc: 'It has to feel right' }] },
  { id: 'novelty', multi: false, title: 'How adventurous are you feeling?', hint: 'We can balance favorites and new discoveries.', options: [
    { id: 'n1', label: 'Stick to what I know', desc: 'Show me familiar types of places' },
    { id: 'n2', label: 'A mix of familiar and new' },
    { id: 'n3', label: 'Surprise me', desc: 'I want to discover something different' }] },
];

const PRESETS = [
  { name: 'Work or study', categories: ['Cafés', 'Coworking spaces'],
    answers: { vibe: ['v1'], company: ['c1'], musts: ['m1'], priority: ['p3', 'p4'] } },
  { name: 'Out with friends', categories: ['Cafés', 'Restaurants'],
    answers: { vibe: ['v2'], company: ['c3'], priority: ['p4'] } },
  { name: 'Family outing', categories: ['Parks and outdoors', 'Bakeries'],
    answers: { vibe: ['v5'], company: ['c4'], priority: ['p2', 'p3'] } },
];

const RADII = Object.keys(radii);

// ---------------- SMALL PIECES ----------------
const Pin = ({ x, y, n, dark = false }) => (
  <>
    <Circle cx={x} cy={y} r={15} fill={dark ? C.ink : C.accent} />
    <SvgText x={x} y={y + 5} fill="#fff" fontSize="12" fontWeight="bold" textAnchor="middle">{n}</SvgText>
  </>
);

const MapArt = ({ variant }) => {
  if (variant === 'location') {
    return (
      <Svg viewBox="0 0 342 130" style={{ width: '100%', aspectRatio: 342 / 130, borderRadius: 16 }}>
        <Rect width="342" height="130" fill="#DCE8E3" />
        <Rect x="210" y="14" width="96" height="48" rx="10" fill="#C3DEC9" />
        <Path d="M0 50 H342 M0 96 H342 M90 0 V130 M170 0 V130 M250 0 V130" stroke="#fff" strokeWidth="7" fill="none" />
        <Circle cx="170" cy="65" r="46" fill="#0E7C66" fillOpacity="0.14" stroke="#0E7C66" strokeWidth="2" strokeDasharray="5 4" />
        <Circle cx="170" cy="65" r="9" fill="#0E7C66" stroke="#fff" strokeWidth="3" />
      </Svg>
    );
  }
  const h = variant === 'welcome' ? 190 : 170;
  return (
    <Svg viewBox={`0 0 342 ${h}`} style={{ width: '100%', aspectRatio: 342 / h, borderRadius: 20 }}>
      <Rect width="342" height={h} fill="#DCE8E3" />
      <Path d={`M0 ${h - 40} C80 ${h - 60} 120 ${h - 10} 200 ${h - 30} S320 ${h - 60} 342 ${h - 50} L342 ${h} L0 ${h}Z`} fill="#BFD8EA" />
      <Rect x="22" y="18" width="90" height="54" rx="10" fill="#C3DEC9" />
      <Path d={`M0 ${h * 0.4} H342 M0 ${h * 0.6} H342 M80 0 V${h} M190 0 V${h} M270 0 V${h}`} stroke="#fff" strokeWidth="7" fill="none" />
      <Pin x={80} y={h * 0.3} n={94} />
      <Pin x={190} y={h * 0.5} n={89} />
      <Pin x={270} y={h * 0.22} n={86} />
      <Pin x={236} y={h * 0.73} n={78} dark />
    </Svg>
  );
};

const Btn = ({ label, onPress, disabled = false, style = undefined }) => (
  <Pressable
    onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
    style={[{ height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
      backgroundColor: disabled ? C.track : C.accent }, style]}>
    <Text style={{ fontSize: 16, fontWeight: '700', color: disabled ? '#5B6677' : '#fff' }}>{label}</Text>
  </Pressable>
);

const BackBtn = ({ onPress, label = undefined }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label || 'Go back'}
    style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff',
      alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ fontSize: 22, color: C.ink, marginTop: -2 }}>‹</Text>
  </Pressable>
);

const Footer = ({ children, row = false }) => (
  <View style={{ paddingHorizontal: 24, paddingTop: 14, paddingBottom: 24, backgroundColor: C.bg, borderTopWidth: 1,
    borderTopColor: '#E1E6EC', flexDirection: row ? 'row' : 'column', alignItems: row ? 'center' : 'stretch', gap: row ? 12 : 10 }}>
    {children}
  </View>
);

const H2 = ({ children }) => (
  <Text style={{ fontSize: 26, lineHeight: 30, fontWeight: '800', color: C.ink, letterSpacing: -0.4 }}>{children}</Text>
);
const Sub = ({ children }) => (
  <Text style={{ fontSize: 14, lineHeight: 20, color: C.mute, marginTop: 6 }}>{children}</Text>
);

const Check = () => (
  <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>✓</Text>
  </View>
);

const CurrencyPicker = ({ currency, onChange }) => (
  <View style={{ gap: 8, marginVertical: 8 }}>
    <Text style={{ color: C.ink, fontWeight: '700' }}>Budget currency</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel="Budget currency"
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Object.entries(currencies).map(([code, { name, symbol }]) => {
        const selected = code === currency;
        return (
          <Pressable key={code} accessibilityRole="radio" accessibilityLabel={name}
            accessibilityState={{ checked: selected }} onPress={() => onChange(code)}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1,
              borderRadius: 12, backgroundColor: selected ? C.tint : C.white, borderColor: selected ? C.accent : C.line }}>
            <Text style={{ color: selected ? C.accentDark : C.ink, fontWeight: '700' }}>{code} {symbol}</Text>
          </Pressable>
        );
      })}
    </View>
  </View>
);

const PreferenceMatches = ({ place, musts }) => {
  const labels = (musts || []).map(id => place.amenities?.[id]).filter(Boolean);
  return labels.length ? <Text style={{ color: C.accentDark, fontWeight: '700', marginTop: 6 }}>
    {labels.join(' · ')}
  </Text> : null;
};

const Header = ({ screen, q, goBack }) => {
  const idx = screen === 'categories' ? 1 : screen === 'questions' ? q + 2 : 8;
  const label = screen === 'categories' ? 'STEP 1 OF 3 · PLACES' : screen === 'questions' ? 'STEP 2 OF 3 · ABOUT YOU' : 'STEP 3 OF 3 · LOCATION';
  return (
    <View style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <BackBtn onPress={goBack} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: C.mute, letterSpacing: 0.5, marginBottom: 8 }}>{label}</Text>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: C.track, overflow: 'hidden' }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.accent, width: `${Math.round((idx / 8) * 100)}%` }} />
        </View>
      </View>
    </View>
  );
};

// ---------------- APP ----------------
export default function App() {
  const [session, setSession] = useState(0);
  return <MatchspotSession key={session} onProfileDeleted={() => setSession(previous => previous + 1)} />;
}

function MatchspotSession({ onProfileDeleted }) {
  const [screen, setScreen] = useState('welcome');
  const { profile, update, deleteProfile, status, saveError } = useProfile(QUESTIONS, PRESETS);
  const { name, currency, cats, ans, presetName, radius, saved, recentAreas } = profile;
  const [recentExpanded, setRecentExpanded] = useState(false);
  const visibleRecent = recentExpanded ? recentAreas : recentAreas.slice(0, 3);
  const [deletingProfile, setDeletingProfile] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [skippedQuestions, setSkippedQuestions] = useState(false);
  const [q, setQ] = useState(0);
  const locationInput = useRef(null);
  const [loc, setLoc] = useState('');
  const [mapCoordinate, setMapCoordinate] = useState(null);
  const [areaChoices, setAreaChoices] = useState([]);
  const [retrySearch, setRetrySearch] = useState(false);
  const [detailOrigin, setDetailOrigin] = useState('results');
  const [loadingFavorite, setLoadingFavorite] = useState('');
  const [favoriteError, setFavoriteError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [locationBusy, setLocationBusy] = useState(false);
  const [places, setPlaces] = useState([]);
  const [place, setPlace] = useState(null);
  const [favoriteDetails, setFavoriteDetails] = useState({});
  const [total, setTotal] = useState(0);

  const [detailInfo, setDetailInfo] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [photoError, setPhotoError] = useState(false);

  useEffect(() => {
    if (screen !== 'detail' || !place) return;
    let active = true;
    enrichPlace(place).then(info => { if (active) setDetailInfo(info); })
      .catch(() => { if (active) setDetailError('Unable to load place details.'); }).finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [screen, place]);

  const catCount = Object.keys(cats).length;
  const quest = QUESTIONS[q];

  const goBack = () => {
    if (locationBusy) return;
    if (screen === 'categories') setScreen('welcome');
    else if (screen === 'questions') { if (q > 0) setQ(q - 1); else setScreen('categories'); }
    else if (screen === 'location') {
      setQ(QUESTIONS.length - 1);
      setScreen(skippedQuestions ? 'categories' : 'questions');
    }
    else if (screen === 'results') setScreen('location');
    else if (screen === 'detail') setScreen(detailOrigin);
  };
  const nextQ = () => { if (q < QUESTIONS.length - 1) setQ(q + 1); else setScreen('location'); };
  const applyPreset = (preset) => {
    update('cats', Object.fromEntries(preset.categories.map(category => [category, true])));
    update('ans', previous => {
      // Preserve budget and other personal choices outside the scenario.
      const next = { ...previous };
      for (const key of ['vibe', 'company', 'musts', 'priority']) {
        next[key] = preset.answers[key] || [];
      }
      return next;
    });
    update('presetName', preset.name);
  };

  const toggleCat = (category) => {
    update('presetName', '');
    update('cats', previous => {
      const next = { ...previous };
      if (next[category]) delete next[category];
      else next[category] = true;
      return next;
    });
  };

  const pickOpt = (id) => {
    if (quest.multi) update('presetName', '');
    update('ans', previous => {
      if (!quest.multi) {
        // Tapping the selected option again clears the answer.
        if (previous[quest.id] === id) {
          const { [quest.id]: _removed, ...rest } = previous;
          return rest;
        }
        return { ...previous, [quest.id]: id };
      }
      const selected = previous[quest.id] || [];
      const next = selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id];
      return { ...previous, [quest.id]: next };
    });
  };
  const answered = quest.multi ? (ans[quest.id] || []).length > 0 : !!ans[quest.id];

  const editLocation = (value) => {
    setLoc(value);
    setMapCoordinate(null);
    setAreaChoices([]);
    setRetrySearch(false);
    setLocationError('');
  };

  const selectArea = ({ coordinate, label }) => {
    setMapCoordinate(coordinate);
    setLoc(label);
    setAreaChoices([]);
    setRetrySearch(false);
    setLocationError('');
  };

  const selectPoint = async (coordinate) => {
    let label = '';
    try {
      label = await describePoint(coordinate);
    } catch { /* The map still identifies the exact point when no address is available. */ }
    selectArea({ coordinate, label: label || coordinate.latitude.toFixed(5) + ', ' + coordinate.longitude.toFixed(5) });
  };

  const selectMapCoordinate = async (coordinate) => {
    setLocationBusy(true);
    try { await selectPoint(coordinate); } finally { setLocationBusy(false); }
  };

  const previewLocation = async () => {
    setLocationBusy(true);
    setLocationError('');
    try {
      const match = loc.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if (match) {
        const coordinate = { latitude: Number(match[1]), longitude: Number(match[2]) };
        if (!validCoordinate(coordinate)) throw new Error('Enter valid latitude and longitude coordinates.');
        await selectPoint(coordinate);
      } else {
        const matches = await findAreas(loc.trim());
        if (matches.length === 1) selectArea(matches[0]);
        else setAreaChoices(matches);
      }
    } catch (error) {
      setLocationError(error.message || 'Unable to find that area.');
    } finally {
      setLocationBusy(false);
    }
  };

  const useCurrentLocation = async () => {
    setLocationBusy(true);
    setLocationError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error('Location permission was not granted.');
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coordinate = { latitude: result.coords.latitude, longitude: result.coords.longitude };
      await selectPoint(coordinate);
    } catch (error) {
      setLocationError(error.message || 'Unable to get your current location.');
    } finally {
      setLocationBusy(false);
    }
  };

  const showMatches = async () => {
    if (!mapCoordinate || locationBusy) return;
    setLocationBusy(true);
    setLocationError('');
    try {
      const center = mapCoordinate;
      const { places: nearby } = await findPlaces(center, radii[radius], Object.keys(cats));
      setRetrySearch(false);
      update('recentAreas', previous => uniqueRecentAreas([{ coordinate: center, label: loc }, ...previous]));
      setRecentExpanded(false);
      setTotal(nearby.length);
      setPlaces(nearby.slice(0, 100));
      setScreen('results');
    } catch (error) {
      setRetrySearch(true);
      setLocationError(error.message || 'Search failed. Please try again.');
    } finally {
      setLocationBusy(false);
    }
  };

  const openPlace = (item, origin = 'results') => {
    setDetailError('');
    setDetailInfo(item);
    setPhotoError(false);
    setDetailLoading(true);
    setDetailOrigin(origin);
    setPlace(item);
    setScreen('detail');
  };

  const removeFavorite = (id) => update('saved', previous => {
    const next = { ...previous };
    delete next[id];
    return next;
  });

  // Older profiles only stored an OSM ID. Fetch its details once on request.
  const loadFavorite = async (id) => {
    setLoadingFavorite(id);
    setFavoriteError('');
    try {
      const item = await findSavedPlace(id);
      setFavoriteDetails(previous => ({ ...previous, [id]: item }));
    } catch (error) {
      setFavoriteError(error.message);
    } finally {
      setLoadingFavorite('');
    }
  };

  let body = null;

  // ---- WELCOME ----
  if (status === 'loading') {
    body = <View style={{ padding: 24 }}><Sub>Loading your profile…</Sub></View>;
  } else if (screen === 'delete-profile') {
    body = <View style={{ padding: 24, gap: 16 }}>
      <H2>Delete your profile?</H2>
      <Sub>This permanently removes your name, preferences, recent searches and saved places from this device.</Sub>
      {deleteError ? <Text accessibilityRole="alert">{deleteError}</Text> : null}
      <Btn label="Cancel" disabled={deletingProfile} onPress={() => setScreen('welcome')} />
      <Pressable disabled={deletingProfile} accessibilityRole="button" onPress={async () => {
        setDeletingProfile(true);
        setDeleteError('');
        try {
          if (await deleteProfile()) onProfileDeleted();
        } catch {
          setDeletingProfile(false);
          setDeleteError('Could not delete your profile. Please try again.');
        }
      }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#A33B32', fontWeight: '700' }}>{deletingProfile ? 'Deleting…' : 'Delete permanently'}</Text>
      </Pressable>
    </View>;
  } else if (screen === 'welcome') {
    body = (
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 28, gap: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#fff' }} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>Matchspot</Text>
        </View>
        <View style={{ gap: 8 }}>
          <Pressable onPress={() => setEditingProfile(value => !value)} accessibilityRole="button"
            accessibilityLabel="My profile" accessibilityState={{ expanded: editingProfile }}
            style={({ pressed }) => ({
              minHeight: 60, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10,
              flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1,
              borderColor: C.accent, backgroundColor: pressed || editingProfile ? C.tint : C.white,
            })}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.accentDark,
              alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Circle cx={12} cy={8} r={3.5} fill="none" stroke={C.white} strokeWidth={2} />
                <Path d="M4.5 20a7.5 7.5 0 0 1 15 0" fill="none" stroke={C.white} strokeWidth={2} strokeLinecap="round" />
              </Svg>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, color: C.ink, fontWeight: '700' }}>My profile</Text>
              {!!name.trim() && <Text numberOfLines={1} style={{ color: C.mute }}>{name.trim()}</Text>}
            </View>
            <Svg width={20} height={20} viewBox="0 0 20 20">
              <Path d={editingProfile ? 'M4 13l6-6 6 6' : 'M4 7l6 6 6-6'} fill="none"
                stroke={C.accentDark} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
          {editingProfile && <View style={{ padding: 16, backgroundColor: C.white, borderRadius: 16, gap: 8 }}>
            <Text style={{ color: C.ink, fontWeight: '700' }}>Display name</Text>
            <TextInput value={name} onChangeText={value => update('name', value)} maxLength={60}
              accessibilityLabel="Display name" placeholder="Your name (optional)"
              style={{ minHeight: 44, borderBottomWidth: 1, borderColor: C.line, color: C.ink }} />
            <Sub>{Object.keys(cats).join(' · ') || 'No place categories selected'} · {radius}</Sub>
            <CurrencyPicker currency={currency} onChange={code => update('currency', code)} />
            {QUESTIONS.map(question => {
              const value = ans[question.id];
              const labels = question.options.filter(option => question.multi ? value?.includes(option.id) : value === option.id);
              return labels.length ? <Text key={question.id} style={{ color: C.mute }}>{labels.map(option => preferenceLabel(option, currency)).join(' · ')}</Text> : null;
            })}
            <Text style={{ fontSize: 18, fontWeight: '700', color: C.ink }}>My saved places</Text>
            {!Object.keys(saved).length && <Sub>Places you save will appear here.</Sub>}
            {Object.entries(saved).map(([id, item]) => (
              <View key={id} style={{ borderTopWidth: 1, borderColor: C.line, paddingVertical: 6 }}>
                {item === true && !favoriteDetails[id] ? <>
                  <Sub>Saved place · {id}</Sub>
                  <Btn label={loadingFavorite === id ? 'Loading…' : 'Load place details'} disabled={!!loadingFavorite}
                    onPress={() => loadFavorite(id)} />
                  <Pressable accessibilityRole="button" onPress={() => removeFavorite(id)} style={{ paddingVertical: 12 }}>
                    <Text>Remove from saved places</Text>
                  </Pressable>
                </> : <Pressable accessibilityRole="button" onPress={() => openPlace(favoriteDetails[id] || item, 'welcome')} style={{ minHeight: 44 }}>
                  <Text style={{ color: C.accentDark, fontWeight: '700' }}>{(favoriteDetails[id] || item).name}</Text>
                  <Sub>{(favoriteDetails[id] || item).address || 'Address unavailable · View on map'}</Sub>
                </Pressable>}
              </View>
            ))}
            {favoriteError ? <Text accessibilityRole="alert">{favoriteError}</Text> : null}
            <Btn label="Edit preferences" onPress={() => setScreen('categories')} />
            <Pressable accessibilityRole="button" onPress={() => {
              setDeleteError('');
              setScreen('delete-profile');
            }} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: '#A33B32', fontWeight: '700' }}>Delete local profile</Text>
            </Pressable>
          </View>}
        </View>
        <MapArt variant="welcome" />
        <View style={{ gap: 10 }}>
          <Text style={{ fontSize: 30, lineHeight: 34, fontWeight: '800', color: C.ink, letterSpacing: -0.5 }}>
            Find places that fit you, not just places nearby.
          </Text>
          <Text style={{ fontSize: 15, lineHeight: 22, color: C.mute }}>
            Choose the places you want to explore and search around any neighborhood.
          </Text>
        </View>
        <View style={{ gap: 10 }}>
          {['Pick the kinds of places you want', 'Answer a few quick questions about you', 'Choose a location and explore nearby places'].map((t, i) => (
            <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: C.accentDark }}>{i + 1}</Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '600', color: C.ink, flex: 1 }}>{t}</Text>
            </View>
          ))}
        </View>
        <View style={{ alignItems: 'center', gap: 10, marginTop: 4 }}>
          <Btn label={catCount ? 'Search with my preferences' : 'Get started'} onPress={() => {
            setSkippedQuestions(catCount > 0);
            setScreen(catCount ? 'location' : 'categories');
          }} style={{ alignSelf: 'stretch' }} />
          {catCount > 0 && <Pressable onPress={() => setScreen('categories')} accessibilityRole="button"
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: C.accentDark, fontWeight: '700' }}>Change preferences</Text>
          </Pressable>}
        </View>
      </ScrollView>
    );
  }

  // ---- CATEGORIES ----
  if (screen === 'categories') {
    body = (
      <View style={{ flex: 1 }}>
        <Header screen={screen} q={q} goBack={goBack} />
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 12 }}>
          <H2>What kind of places are you looking for?</H2>
          <Sub>Pick your own categories or start with a scene.</Sub>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 16 }}>
            {PRESETS.map(preset => {
              const selected = presetName === preset.name;
              return (
                <Pressable key={preset.name} onPress={() => applyPreset(preset)} accessibilityRole="button"
                  accessibilityState={{ selected }} style={{ minHeight: 44, justifyContent: 'center',
                    paddingHorizontal: 14, borderRadius: 22, backgroundColor: selected ? C.accent : C.tint }}>
                  <Text style={{ color: selected ? C.white : C.accentDark, fontWeight: '700' }}>{preset.name}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={{ color: C.ink, fontWeight: '700' }}>Place categories</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 18 }}>
            {CATS.map((c) => {
              const on = !!cats[c];
              return (
                <Pressable key={c} onPress={() => toggleCat(c)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ width: '47.5%', minHeight: 64, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2,
                    borderColor: on ? C.accent : C.line, backgroundColor: on ? C.tint : '#fff',
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink, flex: 1 }}>{c}</Text>
                  {on ? <Check /> : null}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        <Footer>
          <Text style={{ textAlign: 'center', fontSize: 13, fontWeight: '600', color: C.mute }}>
            {catCount === 0 ? 'Select at least one to continue' : `${catCount} selected`}
          </Text>
          {presetName ? (
            <Pressable accessibilityRole="button" onPress={() => { setSkippedQuestions(false); setQ(0); setScreen('questions'); }}
              style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: C.accentDark, fontWeight: '700' }}>Review preferences</Text>
            </Pressable>
          ) : null}
          <Btn label={presetName ? 'Choose search area' : 'Continue'} disabled={catCount === 0} onPress={() => {
            setSkippedQuestions(!!presetName);
            setQ(0);
            setScreen(presetName ? 'location' : 'questions');
          }} />
        </Footer>
      </View>
    );
  }

  // ---- QUESTIONS ----
  if (screen === 'questions') {
    const sel = ans[quest.id];
    body = (
      <View style={{ flex: 1 }}>
        <Header screen={screen} q={q} goBack={goBack} />
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 12 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.accentDark, marginBottom: 8 }}>Question {q + 1} of {QUESTIONS.length}</Text>
          <H2>{quest.title}</H2>
          <Sub>{quest.hint}</Sub>
          {quest.id === 'budget' && <Sub>Budget levels stay the same in every currency. You can change {currency} ({currencies[currency].symbol}) in My profile.</Sub>}
          <View style={{ gap: 10, marginTop: 18 }}>
            {quest.options.map((o) => {
              const on = quest.multi ? (sel || []).includes(o.id) : sel === o.id;
              return (
                <Pressable key={o.id} onPress={() => pickOpt(o.id)} accessibilityRole={quest.multi ? 'checkbox' : 'radio'}
                  accessibilityState={{ checked: on }}
                  style={{ minHeight: 58, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 16, borderWidth: 2,
                    borderColor: on ? C.accent : C.line, backgroundColor: on ? C.tint : '#fff',
                    flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <View style={{ width: 22, height: 22, borderRadius: quest.multi ? 6 : 11, borderWidth: 2,
                    borderColor: on ? C.accent : '#8A95A5', backgroundColor: on ? C.accent : '#fff',
                    alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>✓</Text> : null}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>{preferenceLabel(o, currency)}</Text>
                    {o.desc ? <Text style={{ fontSize: 13, color: C.mute }}>{o.desc}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        <Footer row>
          <Pressable onPress={nextQ} style={{ height: 56, paddingHorizontal: 18, justifyContent: 'center' }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.mute }}>Skip</Text>
          </Pressable>
          <Btn label={q === QUESTIONS.length - 1 ? 'Continue' : 'Next'} disabled={!answered} onPress={nextQ} style={{ flex: 1 }} />
        </Footer>
      </View>
    );
  }

  // ---- LOCATION ----
  if (screen === 'location') {
    body = (
      <View style={{ flex: 1 }}>
        <Header screen={screen} q={q} goBack={goBack} />
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 12, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View>
            <H2>Where do you want to go?</H2>
            <Sub>Enter an address, school or landmark to search around it.</Sub>
          </View>
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: C.mute }}>Target location</Text>
            <View style={{ height: 56, borderRadius: 16, backgroundColor: '#fff', borderWidth: 2, borderColor: C.line,
              paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 16, color: C.mute }}>⌕</Text>
              <TextInput ref={locationInput} editable={!locationBusy} value={loc} onChangeText={editLocation} placeholder="Address or place, e.g. AUEB"
                returnKeyType="search" onSubmitEditing={() => {
                  if (loc.trim() && !locationBusy && !mapCoordinate && !areaChoices.length) previewLocation();
                }}
                placeholderTextColor="#6B7686" accessibilityLabel="Target location"
                style={{ flex: 1, fontSize: 16, fontWeight: '600', color: C.ink }} />
              {loc.length > 0 && <Pressable disabled={locationBusy} accessibilityRole="button"
                accessibilityLabel="Clear target location" onPress={() => {
                  editLocation('');
                  locationInput.current?.focus();
                }}
                style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', opacity: locationBusy ? 0.55 : 1 }}>
                <Text style={{ color: C.accentDark, fontWeight: '700' }}>Clear</Text>
              </Pressable>}
            </View>
          </View>
          <Pressable onPress={useCurrentLocation} disabled={locationBusy} accessibilityRole="button"
            style={{ height: 48, borderRadius: 14, borderWidth: 2, borderColor: C.accent, backgroundColor: '#fff',
              alignItems: 'center', justifyContent: 'center', opacity: locationBusy ? 0.55 : 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.accentDark }}>Use my current location</Text>
          </Pressable>
          {(areaChoices.length > 0 || recentAreas.length > 0) && <View style={{ gap: 8 }}>
            <Text style={{ fontWeight: '700', color: C.ink }}>{areaChoices.length ? 'Select a matching location' : 'Recent searches'}</Text>
            {(areaChoices.length ? areaChoices : visibleRecent).map((area, index) => (
              <View key={areaChoices.length ? area.label + index : area.coordinate.latitude + ',' + area.coordinate.longitude}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 12 }}>
                <Pressable disabled={locationBusy} onPress={() => selectArea(area)} accessibilityRole="button"
                  style={{ flex: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
                  <Text style={{ color: C.accentDark }}>{area.label}</Text>
                </Pressable>
                {!areaChoices.length && <Pressable accessibilityRole="button" accessibilityLabel={'Delete ' + area.label + ' from recent searches'}
                  onPress={() => update('recentAreas', previous => previous.filter(item => item !== area))}
                  style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
                  <Text style={{ color: C.mute }}>Delete</Text>
                </Pressable>}
              </View>
            ))}
            {!areaChoices.length && recentAreas.length > 3 && <Pressable accessibilityRole="button"
              accessibilityState={{ expanded: recentExpanded }} onPress={() => setRecentExpanded(value => !value)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
              <Text style={{ color: C.accentDark }}>{recentExpanded ? 'Show less' : 'Show all (' + recentAreas.length + ')'}</Text>
            </Pressable>}
          </View>}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: C.mute }}>Search radius</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {RADII.map((r) => {
                const on = radius === r;
                return (
                  <Pressable key={r} disabled={locationBusy} onPress={() => update('radius', r)} accessibilityRole="button" accessibilityState={{ selected: on }}
                    style={{ flex: 1, height: 44, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
                      borderColor: on ? C.accent : C.line, backgroundColor: on ? C.tint : '#fff' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: C.ink }}>{r}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {locationError ? <Text accessibilityRole="alert" style={{ fontSize: 13, lineHeight: 18, color: '#A33B32' }}>{locationError}</Text> : null}
          {mapCoordinate ? (
            <MapPreview key={`${mapCoordinate.latitude}-${mapCoordinate.longitude}-${radius}`} coordinate={mapCoordinate} radiusMeters={radii[radius]} onSelectCoordinate={locationBusy ? undefined : selectMapCoordinate} />
          ) : (
            <View style={{ height: 140, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff',
              alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: C.ink, textAlign: 'center' }}>Choose an area to see it on the map</Text>
              <Text style={{ fontSize: 12, color: C.mute, textAlign: 'center', marginTop: 6 }}>Search an address or use your current location.</Text>
            </View>
          )}
        </ScrollView>
        <Footer>
          {mapCoordinate && <Text style={{ fontWeight: '700', color: C.ink }}>{loc} · {radius}</Text>}
          <Btn label={locationBusy ? 'Searching…' : mapCoordinate ? (retrySearch ? 'Retry nearby search' : 'Find nearby places') : 'Find location'}
            disabled={!loc.trim() || locationBusy || (!mapCoordinate && areaChoices.length > 0)} onPress={mapCoordinate ? showMatches : previewLocation} />
        </Footer>
      </View>
    );
  }

  // ---- RESULTS ----
  if (screen === 'results') {
    body = (
      <View style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackBtn onPress={goBack} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.mute, letterSpacing: 0.5 }}>SEARCH AREA</Text>
            <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: '800', color: C.ink }}>{(loc || 'Current location') + ' · ' + radius}</Text>
          </View>
          <Pressable onPress={() => setScreen('categories')} accessibilityRole="button"
            style={{ height: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', justifyContent: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: C.ink }}>Edit</Text>
          </Pressable>
        </View>
        <FlatList data={places} keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 20, gap: 12 }}
          ListHeaderComponent={<View style={{ gap: 10 }}>
            <MapPreview coordinate={mapCoordinate} radiusMeters={radii[radius]} places={places} onSelectPlace={openPlace} />
            <H2>Nearby places</H2>
            <Sub>{Object.keys(cats).join(' · ')}</Sub>
            <Text style={{ color: C.mute }}>{total} found · Nearest first · Up to 20 results</Text>
          </View>}
          ListEmptyComponent={<Sub>No places found. Try a larger radius, another area or different categories.</Sub>}
          renderItem={({ item }) => (
            <Pressable onPress={() => openPlace(item)} accessibilityRole="button"
              style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 16 }}>
              <Text style={{ color: C.ink, fontWeight: '700', fontSize: 17 }}>{item.name}</Text>
              <Sub>{item.type} · {formatDistance(item.distance)}</Sub>
              <PreferenceMatches place={item} musts={ans.musts} />
            </Pressable>
          )}
        />
      </View>
    );
  }

  // ---- DETAIL ----
  if (screen === 'detail') {
    const isSaved = !!saved[place.id];
    const info = detailInfo || place;
    const reasons = (ans.musts || []).map(id => info.amenities?.[id]).filter(Boolean);
    body = (
      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 14 }}>
          <BackBtn onPress={goBack} />
          <H2>{place.name}</H2>
          <View style={{ minHeight: 104, padding: 16, gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 16, backgroundColor: C.white }}>
            <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>Why this place?</Text>
            <Sub>A personalized recommendation will appear here.</Sub>
          </View>
          {detailError ? <Text accessibilityRole="alert">{detailError}</Text> : null}
          {info.photo && !photoError ? <>
            <Image source={{ uri: info.photo.url }} onError={() => setPhotoError(true)}
              accessibilityLabel={place.name + ' photo'} style={{ width: '100%', height: 220, borderRadius: 16 }} />
            {info.photo.provider === 'google' ? <View style={{ backgroundColor: C.white, padding: 10 }}>
              <Text style={{ color: '#5E5E5E', fontSize: 14 }}>Google Maps</Text>
              {(info.photo.authors || []).map((author, index) => <Text key={index}
                accessibilityRole={author.uri ? 'link' : 'text'}
                onPress={author.uri ? () => Linking.openURL(author.uri) : undefined}
                style={{ color: '#5E5E5E', fontSize: 13 }}>{author.displayName}</Text>)}
            </View> : <Text accessibilityRole="link" onPress={() => Linking.openURL(info.photo.creditUrl)}
              style={{ color: C.accentDark }}>{info.photo.provider === 'website' ? 'View source website' : 'Photo source and license'}</Text>}
          </> : process.env.EXPO_PUBLIC_PLACES_DEMO === '1' ? null : <Sub>{detailLoading ? 'Looking for a photo…' : 'No photo available for this place.'}</Sub>}
          <Sub>{place.type}{detailOrigin === 'results' ? ' · ' + formatDistance(place.distance) + ' from the search center' : ''}</Sub>
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>About this place</Text>
          {info.description ? <Sub>{info.description}</Sub> : <Sub>{info.cuisine ? info.cuisine.replace(/;/g, ', ') + ' · ' : ''}{info.type}</Sub>}
          {info.address ? <Sub>{info.address}</Sub> : null}
          {info.hours ? <Sub>{Array.isArray(info.hours) ? info.hours.join('\n') : info.hours}</Sub> : null}
          {typeof info.rating === 'number' && <Sub>★ {info.rating} ({info.ratingCount || 0} ratings)</Sub>}
          {info.website && /^https?:\/\//i.test(info.website) ? <Text accessibilityRole="link"
            onPress={() => Linking.openURL(info.website)} style={{ color: C.accentDark }}>Visit website</Text> : null}
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>Distance and preferences</Text>
          {detailOrigin === 'results' && <Sub>{formatDistance(place.distance)} from your search center.</Sub>}
          {reasons.map(reason => <Sub key={reason}>Matches your preference · {reason}</Sub>)}
          {!reasons.length && <Sub>{detailLoading ? 'Checking your preferences…' : 'Detailed information about your preferences is unavailable for this place.'}</Sub>}
          {(info.attributions || []).map((credit, index) => <Text key={index} accessibilityRole={credit.providerUri ? 'link' : 'text'}
            onPress={credit.providerUri ? () => Linking.openURL(credit.providerUri) : undefined}
            style={{ color: C.mute }}>{credit.provider}</Text>)}
          <Text style={{ fontSize: 14, color: '#5E5E5E' }}>Google Maps</Text>
        </ScrollView>
        <Footer row>
          <Pressable onPress={() => isSaved ? removeFavorite(place.id) : update('saved', previous => ({ ...previous, [place.id]: place.id.startsWith('google/') ? true : place }))} accessibilityRole="button"
            accessibilityState={{ selected: isSaved }}
            style={{ width: 116, height: 56, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
              borderColor: isSaved ? C.accent : C.line, backgroundColor: isSaved ? C.tint : '#fff' }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{isSaved ? 'Saved' : 'Save'}</Text>
          </Pressable>
          <Btn label="Get directions" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${place.coordinate.latitude},${place.coordinate.longitude}`)} style={{ flex: 1 }} />
        </Footer>
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }}>
      <StatusBar barStyle="dark-content" />
      {(status === 'read-error' || saveError) && <Text accessibilityRole="alert" style={{ padding: 12, color: '#A33B32' }}>
        {saveError ? 'Your latest profile changes could not be saved on this device.' : 'Your profile could not be loaded. Changes will last for this session only.'}
      </Text>}
      {body}
    </SafeAreaView>
  );
}
