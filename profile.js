import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { currencies } from './currency';
import { categories, radii, validCoordinate } from './nearby';

const storageKey = 'matchspot.profile.v1';

export function uniqueRecentAreas(areas) {
  const recent = [];
  for (const area of areas) {
    if (!validCoordinate(area?.coordinate) || typeof area.label !== 'string' || !area.label.trim()) continue;
    const { latitude, longitude } = area.coordinate;
    const duplicate = recent.some(other => {
      const latDiff = Math.abs(other.coordinate.latitude - latitude);
      const lonDiff = Math.abs(other.coordinate.longitude - longitude);
      if (latDiff < 0.00001 && lonDiff < 0.00001) return true;
      return latDiff < 0.001 && lonDiff < 0.001 &&
        other.label.trim().toLowerCase() === area.label.trim().toLowerCase();
    });
    if (!duplicate) recent.push(area);
    if (recent.length === 5) break;
  }
  return recent;
}

function readProfile(raw, questions, presets) {
  const data = JSON.parse(raw || '{}') || {};
  const answers = {};
  for (const question of questions) {
    const value = data.ans?.[question.id];
    const values = Array.isArray(value) ? value : [value];
    const valid = question.options.map(option => option.id).filter(id => values.includes(id));
    if (valid.length) answers[question.id] = question.multi ? valid : valid[0];
  }
  return {
    currency: typeof data.currency === 'string' && Object.hasOwn(currencies, data.currency) ? data.currency : 'USD',
    name: typeof data.name === 'string' ? data.name.slice(0, 60) : '',
    cats: Object.fromEntries(categories.filter(category => data.cats?.[category] === true).map(category => [category, true])),
    ans: answers,
    radius: Object.hasOwn(radii, data.radius) ? data.radius : '1 km',
    presetName: presets.some(preset => preset.name === data.presetName) ? data.presetName : '',
    recentAreas: Array.isArray(data.recentAreas) ? uniqueRecentAreas(data.recentAreas) : [],
    saved: Object.fromEntries(Object.entries(data.saved || {}).filter(([id, on]) => (on === true ? (/^(node|way|relation)\/\d+$/.test(id) || /^google\/[A-Za-z0-9_-]+$/.test(id)) : /^(node|way|relation|map)\/\d+$/.test(id) && on?.id === id && typeof on.name === 'string' && validCoordinate(on.coordinate)))),
  };
}

export function useProfile(questions, presets) {
  const [profile, setProfile] = useState(() => readProfile(null, questions, presets));
  const [status, setStatus] = useState('loading');
  const [saveError, setSaveError] = useState(false);
  const queue = useRef(Promise.resolve());
  const lastSnapshot = useRef('');
  const deleting = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (!active) return;
      const loaded = readProfile(raw, questions, presets);
      lastSnapshot.current = JSON.stringify(loaded);
      setProfile(loaded);
      setStatus('ready');
    }).catch(() => {
      if (active) setStatus('read-error');
    });
    return () => { active = false; };
  }, [questions, presets]);

  useEffect(() => {
    if (status !== 'ready' || deleting.current) return;
    const snapshot = JSON.stringify(profile);
    if (snapshot === lastSnapshot.current) return;
    lastSnapshot.current = snapshot;
    // Keep rapid edits in order even when storage is slow.
    queue.current = queue.current.then(() => AsyncStorage.setItem(storageKey, snapshot))
      .then(() => setSaveError(false), () => setSaveError(true));
  }, [profile, status]);

  function update(key, value) {
    if (deleting.current) return;
    setProfile(previous => ({
      ...previous,
      [key]: typeof value === 'function' ? value(previous[key]) : value,
    }));
  }
  async function deleteProfile() {
    if (deleting.current) return false;
    deleting.current = true;
    try {
      await queue.current;
      await AsyncStorage.removeItem(storageKey);
      // The caller starts a new session after a successful deletion.
      return true;
    } catch (error) {
      deleting.current = false;
      throw error;
    }
  }
  return { profile, update, deleteProfile, status, saveError };
}
