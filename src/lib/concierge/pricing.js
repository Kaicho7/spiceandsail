/**
 * Deterministic quote engine — SERVER ONLY.
 * Rules enforced in code (never by the AI model):
 *   1. Never quote below the catalogue floor; custom overrides need a margin check.
 *   2. Per-person services use the published group tier, zone, inclusion option
 *      and child rate/age policy where the catalogue provides them.
 *   3. Per-vehicle transfers quote the vehicle class that fits the whole party
 *      (children count as seats) and add any requested child seat/booster fee.
 *   4. Per-boat charters select the published duration tier and enforce the
 *      maximum guest capacity (children included).
 *   5. Services with no verified catalogue price return "price on request".
 *   6. Pickup supplements outside a service's zones are flagged.
 *   7. Seasonal discounts apply only when a travel date is supplied.
 */
'use strict';

const { getService, zoneName, CATALOGUE_VERSION, CONFIG } = require('./catalogue');
const hotelContracts = require('./hotel-contracts');

function money(n) {
  return '$' + Math.round(n).toLocaleString('en-US');
}

function range(low, high) {
  if (low == null || high == null) return 'price on request';
  if (low === high) return money(low);
  return money(low) + '–' + money(high);
}

function parsePriceNumber(raw) {
  if (raw == null) return null;
  const n = Number(String(raw).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function normalizePref(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[_/]+/g, ' ')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function prefTokens(value) {
  return normalizePref(value).split(' ').filter(function (w) { return w.length >= 2 || /^\d+$/.test(w); });
}

var TIER_KIND_WORDS = { private: true, shared: true, group: true, budget: true, boat: true, tour: true };

function meaningfulPrefTokens(value) {
  return prefTokens(value).filter(function (w) { return !TIER_KIND_WORDS[w]; });
}

function matchScore(text, tokens) {
  if (!tokens || !tokens.length) return 0;
  const lower = normalizePref(text);
  let score = 0;
  for (const token of tokens) {
    if (lower.indexOf(token) >= 0) score++;
  }
  return score;
}

function textMatchesPref(text, value) {
  const tokens = prefTokens(value);
  if (!tokens.length) return false;
  const lower = normalizePref(text);
  return tokens.every(function (token) { return lower.indexOf(token) >= 0; });
}

/** Parse published tier strings into selectable group tiers with price options. */
function parseTieredDisplay(tieredDisplay) {
  if (!tieredDisplay) return [];
  const tiers = [];
  for (const part of String(tieredDisplay).split('•')) {
    const text = part.trim();
    if (!text || !/\$\s*\d/.test(text)) continue;
    const label = (text.split(/\$\s*\d/)[0] || text)
      .replace(/[:\s]+$/, '')
      .replace(/\s+from$/i, '')
      .replace(/[:\s]+$/, '')
      .trim() || 'Published option';
    const group = label.match(/(\d+)\s*(?:[–-]\s*(\d+))?\s*(?:guests?|pax|riders?|passengers?)/i);
    const maxMatch = label.match(/\bmax\s*(\d+)/i);
    const options = [];
    for (const sub of text.split('/')) {
      const match = sub.match(/\$\s*(\d[\d,]*(?:\.\d+)?)\s*(?:[–-]\s*\$?\s*(\d[\d,]*(?:\.\d+)?))?/);
      if (!match) continue;
      const low = parsePriceNumber(match[1]);
      const high = match[2] ? parsePriceNumber(match[2]) : low;
      if (low == null) continue;
      let zone = 'any';
      if (/stone\s*town/i.test(sub)) zone = 'stone-town';
      else if (/matemwe/i.test(sub)) zone = 'matemwe';
      else if (/nungwi|kendwa/i.test(sub)) zone = 'nungwi';
      else if (/beach|north/i.test(sub)) zone = 'beach';
      let optionLabel = sub.trim();
      if (optionLabel.toLowerCase().indexOf(label.toLowerCase()) === 0) {
        optionLabel = optionLabel.slice(label.length).replace(/^[:\s–-]+/, '').trim();
      }
      if (!optionLabel || !/\$\s*\d/.test(optionLabel)) optionLabel = sub.trim();
      options.push({ low, high, zone, label: optionLabel });
    }
    if (!options.length) continue;
    const kind = /^child\b/i.test(label)
      ? 'child'
      : /shared|group|budget/i.test(label)
        ? 'shared'
        : /private/i.test(label)
          ? 'private'
          : 'variant';
    tiers.push({
      label,
      min: group ? Number(group[1]) : (maxMatch ? 1 : null),
      max: group ? (group[2] ? Number(group[2]) : Number(group[1])) : (maxMatch ? Number(maxMatch[1]) : null),
      kind,
      options,
    });
  }
  return tiers;
}

function selectTier(tiers, adults, preference) {
  const selectable = (tiers || []).filter(function (t) { return t.kind !== 'child'; });
  if (!selectable.length) return { tier: null, note: '' };
  const pref = normalizePref(preference);
  const wantsPrivate = /\bprivate\b/.test(pref);
  const wantsShared = /\b(shared|group|budget)\b/.test(pref);
  let pool = selectable;
  if (wantsPrivate) {
    const priv = selectable.filter(function (t) { return t.kind === 'private'; });
    if (priv.length) pool = priv;
  } else if (wantsShared) {
    const sharedOnly = selectable.filter(function (t) { return t.kind === 'shared'; });
    if (sharedOnly.length) pool = sharedOnly;
  }

  const tokens = prefTokens(preference);
  if (meaningfulPrefTokens(preference).length) {
    let best = 0;
    const scored = pool.map(function (t) {
      const text = t.label + ' ' + t.options.map(function (o) { return o.label; }).join(' ');
      return { tier: t, score: matchScore(text, tokens) };
    });
    for (const item of scored) if (item.score > best) best = item.score;
    if (best > 0) {
      const matched = scored.filter(function (item) { return item.score === best; })
        .map(function (item) { return item.tier; });
      if (matched.length) pool = matched;
    }
  }

  const counted = pool.filter(function (t) { return t.min != null; });
  if (counted.length) {
    const exact = counted.filter(function (t) { return adults >= t.min && adults <= t.max; });
    if (exact.length) {
      const sharedExact = exact.filter(function (t) { return t.kind === 'shared'; });
      const privateExact = exact.filter(function (t) { return t.kind === 'private'; });
      let chosen = exact;
      if (wantsPrivate && privateExact.length) chosen = privateExact;
      else if (wantsShared && sharedExact.length) chosen = sharedExact;
      else if (sharedExact.length) chosen = sharedExact;
      else if (privateExact.length) chosen = privateExact;
      return {
        tier: {
          label: chosen.map(function (t) { return t.label; }).join(' / '),
          options: chosen.reduce(function (all, t) {
            return all.concat(t.options.map(function (o) {
              return Object.assign({}, o, { tierLabel: t.label });
            }));
          }, []),
        },
        note: '',
      };
    }
    const shared = pool.find(function (t) { return t.kind === 'shared'; });
    if (shared) {
      return {
        tier: shared,
        shared: true,
        note: 'Shared/group rate quoted; private upgrades are confirmed on request.',
      };
    }
    const uncountedPrivate = pool.find(function (t) { return t.min == null && t.kind === 'private'; });
    if (uncountedPrivate) return { tier: uncountedPrivate, note: '' };
    const nearest = counted.slice().sort(function (a, b) {
      return Math.abs(a.min - adults) - Math.abs(b.min - adults);
    })[0];
    return { tier: nearest, note: 'Party size is outside the published tiers — our team confirms the final rate.' };
  }

  if (pref) {
    const direct = pool.find(function (t) { return textMatchesPref(t.label, pref); });
    if (direct) return { tier: direct, note: '' };
  }
  const shared = pool.find(function (t) { return t.kind === 'shared'; });
  const priv = pool.find(function (t) { return t.kind === 'private'; });
  const variant = pool.find(function (t) { return t.kind === 'variant'; });
  if (shared && priv && !wantsPrivate && !wantsShared) {
    return { tier: shared, note: 'Shared/group rate quoted; private from ' + money(priv.options[0].low) + ' pp.' };
  }
  return { tier: shared || priv || variant || pool[0], note: '' };
}

function optionDisplayName(option) {
  if (!option || !option.label) return '';
  return String(option.label)
    .replace(/\$\s*\d[\d,]*(?:\.\d+)?\s*(?:[–-]\s*\$?\s*\d[\d,]*(?:\.\d+)?)?\s*(?:pp|per person|per boat)?/i, '')
    .replace(/^[:\s–-]+/, '')
    .replace(/^from\s+/i, '')
    .replace(/^[\(\[]\s*/, '')
    .replace(/[:\)\]]+\s*$/, '')
    .replace(/[:\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function selectOption(tier, pickupZone, preference) {
  if (!tier || !tier.options.length) return null;
  if (tier.options.length === 1) return tier.options[0];

  const pref = normalizePref(preference);
  const tokens = prefTokens(preference);
  if (meaningfulPrefTokens(preference).length && tokens.length) {
    let best = 0;
    let bestOpt = null;
    for (const option of tier.options) {
      const score = matchScore(tier.label + ' ' + option.label, tokens);
      if (score > best) {
        best = score;
        bestOpt = option;
      }
    }
    if (bestOpt && best >= Math.min(tokens.length, 2)) return bestOpt;
  }

  if (pickupZone) {
    const zoneTokens = prefTokens(pickupZone);
    if (zoneTokens.length) {
      let best = 0;
      let bestOpt = null;
      for (const option of tier.options) {
        const score = matchScore(tier.label + ' ' + option.label, zoneTokens);
        if (score > best) {
          best = score;
          bestOpt = option;
        }
      }
      if (bestOpt && best > 0) return bestOpt;
    }
    const wanted = pickupZone === 'stone-town' ? 'stone-town' : 'beach';
    const zoneMatch = tier.options.find(function (o) { return o.zone === wanted; });
    if (zoneMatch) return zoneMatch;
  }

  const low = tier.options.reduce(function (m, o) { return Math.min(m, o.low); }, Infinity);
  const high = tier.options.reduce(function (m, o) { return Math.max(m, o.high); }, 0);
  return {
    low,
    high,
    label: tier.options.map(function (o) { return o.label; }).join(' / '),
    multi: true,
    options: tier.options,
  };
}

function seasonForDate(dateValue) {
  if (!dateValue) return null;
  const match = String(dateValue).match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const mmdd = match[2] + '-' + match[3];
  for (const season of CONFIG.seasons || []) {
    if (mmdd >= season.from && mmdd <= season.to) return season;
  }
  return null;
}

function applySeason(low, high, season, serviceType, category) {
  if (!season) return { low, high, note: '' };
  const pct = category === 'SAF' ? season.safariDiscount : season.dayTripDiscount;
  if (!pct) return { low, high, note: '' };
  return {
    low: Math.round(low * (1 - pct)),
    high: Math.round(high * (1 - pct)),
    note: Math.round(pct * 100) + '% ' + season.name + ' discount applied (' + season.from + '–' + season.to + ').',
  };
}

/** Categorise children by supplied ages (or the published child rate when ages are unknown). */
function classifyChildren(children, childAges, isSafari) {
  const ages = Array.isArray(childAges) ? childAges : [];
  let atChildRate = 0;
  let free = 0;
  let atAdultRate = 0;
  for (let i = 0; i < children; i++) {
    const raw = ages[i];
    const age = raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
    if (!Number.isFinite(age)) {
      atChildRate++;
      continue;
    }
    if (isSafari) {
      if (age < 11) atChildRate++;
      else atAdultRate++;
    } else if (age < 6) {
      free++;
    } else if (age <= 14) {
      atChildRate++;
    } else {
      atAdultRate++;
    }
  }
  return { atChildRate, free, atAdultRate };
}

function requiredChildSeats(input) {
  const cfg = CONFIG || {};
  const fee = Number.isFinite(cfg.transferChildSeatFee) ? cfg.transferChildSeatFee : 10;
  const minAge = Number.isFinite(cfg.transferChildSeatMinAge) ? cfg.transferChildSeatMinAge : 2;
  const maxAge = Number.isFinite(cfg.transferChildSeatAgeMax) ? cfg.transferChildSeatAgeMax : 8;
  if (input.childSeats !== undefined && input.childSeats !== null && input.childSeats !== '') {
    const explicit = Math.max(0, Math.floor(Number(input.childSeats) || 0));
    return { count: explicit, fee, explicit: true };
  }
  if (Array.isArray(input.childAges) && input.childAges.length) {
    const count = input.childAges.reduce(function (sum, raw) {
      const age = Number(raw);
      return sum + (Number.isFinite(age) && age >= minAge && age <= maxAge ? 1 : 0);
    }, 0);
    return { count, fee, explicit: true };
  }
  return { count: 0, fee, explicit: false };
}

function getQuote(input) {
  if (input.serviceSlug && input.serviceSlug.indexOf('hotel:') === 0) {
    const hotelQuote = hotelContracts.hotelQuote(input.serviceSlug.slice(6), input);
    if (hotelQuote) return hotelQuote;
  }
  const svc = getService(input.serviceSlug);
  const adults = Math.max(1, Math.floor(input.adults || 1));
  const children = Math.max(0, Math.floor(input.children || 0));
  const p = svc ? svc.pricing || {} : {};

  const base = {
    ok: false,
    status: 'needs_team_confirmation',
    serviceSlug: input.serviceSlug,
    serviceName: svc ? svc.name : input.serviceSlug,
    serviceType: svc ? svc.type : 'tour',
    currency: 'USD',
    basis: 'on_request',
    totalLow: null,
    totalHigh: null,
    totalDisplay: 'price on request',
    lines: [],
    includes: svc ? svc.includes : [],
    notes: [],
    flags: [],
    reasons: [],
    catalogueVersion: CATALOGUE_VERSION,
  };

  if (!svc) {
    base.reasons.push('Service not found in the catalogue — our team will check.');
    return base;
  }
  base.ok = true;

  const notes = [];
  const flags = [];
  const lines = [];
  const season = seasonForDate(input.date);
  const preference = input.option || input.tourMode || input.mode || input.variant ||
    input.duration || input.inclusion || '';

  if (p.basis === 'on_request' || p.min == null || p.max == null) {
    lines.push({ label: svc.name + ' — rate', low: null, high: null, note: 'No verified catalogue price yet; our team confirms the exact rate.' });
    base.lines = lines;
    base.reasons.push('This experience is not in the verified price catalogue yet — our team will confirm the rate.');
    base.totalDisplay = 'price on request';
    return base;
  }

  // Per-vehicle transfers: choose the vehicle class by party size (children count as seats).
  if (p.basis === 'per_vehicle') {
    const vehicles = Array.isArray(p.vehicles) && p.vehicles.length ? p.vehicles : [
      { maxPax: p.vehicleCapacity || 4, min: p.min, max: p.max, label: 'Private vehicle' },
    ];
    const pax = adults + children;
    const vehicle = vehicles.find(function (v) { return pax <= v.maxPax; });
    if (!vehicle) {
      lines.push({ label: svc.name, low: p.min, high: p.max, note: 'Larger vehicles are confirmed by our team.' });
      base.lines = lines;
      base.reasons.push('Party of ' + pax + ' exceeds the largest verified vehicle (' + vehicles[vehicles.length - 1].maxPax + '); our team confirms the larger-vehicle rate.');
      return base;
    }
    const priced = applySeason(vehicle.min, vehicle.max, season, svc.type, svc.category);
    const seats = requiredChildSeats(input);
    const seatFee = seats.count * seats.fee;
    const totalLow = priced.low + seatFee;
    const totalHigh = priced.high + seatFee;
    const seatLabel = seats.count > 0
      ? ' + ' + seats.count + ' child seat' + (seats.count > 1 ? 's' : '') + '/booster' + (seats.count > 1 ? 's' : '') + ' ' + money(seatFee)
      : '';
    lines.push({
      label: svc.name + ' — ' + vehicle.label + ' (up to ' + vehicle.maxPax + ' guests)',
      low: priced.low,
      high: priced.high,
      note: 'Private, fuel-inclusive, no night surcharge.',
    });
    if (seatFee > 0) {
      lines.push({
        label: seats.count + ' child seat' + (seats.count > 1 ? 's' : '') + '/booster' + (seats.count > 1 ? 's' : '') + ' × ' + money(seats.fee),
        low: seatFee,
        high: seatFee,
        note: 'Reserved with the vehicle.',
      });
      notes.push(seats.count + ' child seat' + (seats.count > 1 ? 's' : '') + '/booster' + (seats.count > 1 ? 's' : '') + ' included at ' + money(seats.fee) + ' each.');
    } else if (children > 0 && !seats.explicit) {
      flags.push('child_seat_confirmation_required');
      notes.push('Children count as passengers in the vehicle. Tell us their ages so we can reserve a child seat/booster (' + money(seats.fee) + ' each where required).');
    }
    base.status = 'quoted';
    base.basis = 'per_vehicle';
    base.vehicle = vehicle.label;
    base.totalLow = totalLow;
    base.totalHigh = totalHigh;
    base.totalDisplay = range(totalLow, totalHigh) + ' (' + vehicle.label + seatLabel + ')';
    if (priced.note) notes.push(priced.note);
    const largest = vehicles[vehicles.length - 1];
    if (vehicles.length > 1 && vehicle.maxPax < largest.maxPax) {
      notes.push('Larger vehicle available: ' + largest.label + ' from ' + money(largest.min) + '.');
    }
    if (svc.duration) notes.push('Duration: ' + svc.duration + '.');
    return finalize(base, lines, notes, flags, input);
  }

  // Per-quad: riders are capped by the verified quad capacity.
  if (p.basis === 'per_quad') {
    const riders = p.riderCapacity || 2;
    if (adults > riders) {
      lines.push({ label: svc.name + ' (quad, up to ' + riders + ' riders)', low: p.min, high: p.max, note: 'Verified rate covers up to ' + riders + ' riders.' });
      base.lines = lines;
      base.reasons.push('Party of ' + adults + ' exceeds the verified quad rider capacity (' + riders + '); our team confirms the larger-vehicle rate.');
      return base;
    }
    lines.push({ label: svc.name + ' — quad (up to ' + riders + ' riders)', low: p.min, high: p.max, note: 'per quad' });
    base.status = 'quoted';
    base.basis = 'per_quad';
    base.totalLow = p.min;
    base.totalHigh = p.max;
    base.totalDisplay = range(p.min, p.max);
    if (svc.duration) notes.push('Duration: ' + svc.duration + '.');
    return finalize(base, lines, notes, flags, input);
  }

  // Per-boat charters are priced per vessel, not per guest, with a hard capacity cap.
  if (p.basis === 'per_boat') {
    const pax = adults + children;
    const maxGuests = p.maxGuests != null ? p.maxGuests : 6;
    if (pax > maxGuests) {
      lines.push({
        label: svc.name + ' — per boat (up to ' + maxGuests + ' guests)',
        low: p.min,
        high: p.max,
        note: 'Verified boat capacity is ' + maxGuests + ' guests including children.',
      });
      base.lines = lines;
      base.reasons.push('Party of ' + pax + ' exceeds the verified private boat capacity (' + maxGuests + ' guests including children); our team confirms a larger vessel.');
      return finalize(base, lines, notes, flags, input);
    }
    const tiers = parseTieredDisplay(p.tieredDisplay);
    let selectedOption = null;
    let selectedLabel = '';
    if (tiers.length) {
      const pref = normalizePref(preference);
      let chosen = null;
      if (pref) {
        chosen = tiers.find(function (t) { return textMatchesPref(t.label, pref); }) ||
          tiers.find(function (t) {
            return t.options.some(function (o) { return textMatchesPref(o.label, pref); });
          });
      }
      if (chosen) {
        selectedOption = chosen.options[0];
        selectedLabel = chosen.label;
      }
    }
    const low = selectedOption ? selectedOption.low : p.min;
    const high = selectedOption ? selectedOption.high : p.max;
    lines.push({
      label: svc.name + (selectedLabel ? ' — ' + selectedLabel : ' — per boat'),
      low,
      high,
      note: 'per boat',
    });
    base.status = 'quoted';
    base.basis = 'per_boat';
    base.maxGuests = maxGuests;
    base.totalLow = low;
    base.totalHigh = high;
    base.totalDisplay = selectedOption
      ? money(low) + ' (' + selectedLabel + ', per boat)'
      : range(low, high) + ' per boat';
    if (tiers.length > 1 && !selectedOption) {
      notes.push('Per-boat options: ' + tiers.map(function (t) {
        return t.label + ' ' + range(t.options[0].low, t.options[0].high);
      }).join(' • ') + '. Tell us your preferred duration.');
    }
    if (p.depositPercent) {
      notes.push(p.depositPercent + '% ' + (p.depositRefundable === false ? 'non-refundable ' : '') +
        'deposit confirms the boat' +
        (p.weatherPolicy === 'reschedule_only' ? '; weather moves the charter to another safe date (no cash refund).' : '.'));
    }
    if (p.balanceDueHours) notes.push('Balance due ' + p.balanceDueHours + ' hours before departure.');
    if (svc.duration && !selectedOption) notes.push('Duration: ' + svc.duration + '.');
    return finalize(base, lines, notes, flags, input);
  }

  // Per-night rentals (e.g. private beach movie night) are priced per booking, not per guest.
  if (p.basis === 'per_night') {
    lines.push({ label: svc.name + ' — per night', low: p.min, high: p.max, note: 'per night (setup included)' });
    base.status = 'quoted';
    base.basis = 'per_night';
    base.totalLow = p.min;
    base.totalHigh = p.max;
    base.totalDisplay = range(p.min, p.max);
    if (svc.duration) notes.push('Duration: ' + svc.duration + '.');
    return finalize(base, lines, notes, flags, input);
  }

  // Per-vehicle / per-scooter daily rentals: priced per unit per day, never multiplied by guests.
  if (p.basis === 'per_vehicle_per_day' || p.basis === 'per_scooter_per_day') {
    const days = Math.max(1, Math.floor(input.days || input.nights || 1));
    let dailyRate = null;
    if (p.tieredDisplay) {
      for (const part of String(p.tieredDisplay).split('•')) {
        const rangeMatch = part.match(/(\d+)\s*[–-]\s*(\d+)\s*days?\s*:\s*\$\s*([\d,]+)/i);
        const plusMatch = part.match(/(\d+)\+\s*days?\s*:\s*\$\s*([\d,]+)/i);
        if (rangeMatch && days >= Number(rangeMatch[1]) && days <= Number(rangeMatch[2])) {
          dailyRate = parsePriceNumber(rangeMatch[3]);
          break;
        }
        if (plusMatch && days >= Number(plusMatch[1]) && !/month/i.test(part)) {
          dailyRate = parsePriceNumber(plusMatch[2]);
        }
      }
    }
    if (!dailyRate) {
      if (days >= 14) dailyRate = p.min;
      else if (days >= 7) dailyRate = p.weeklyRate ? Math.round(p.weeklyRate / 7) : p.min;
      else if (days >= 4) dailyRate = Math.floor((p.min + p.max) / 2);
      else dailyRate = p.max;
    }
    const total = dailyRate * days;
    const unitNoun = p.basis === 'per_scooter_per_day' ? 'scooter' : 'vehicle';
    lines.push({
      label: svc.name + ' — ' + days + ' day' + (days > 1 ? 's' : '') + ' × ' + money(dailyRate) + '/' + unitNoun + '/day',
      low: total,
      high: total,
      note: 'per ' + unitNoun + ' per day',
    });
    base.status = 'quoted';
    base.basis = p.basis;
    base.totalLow = total;
    base.totalHigh = total;
    base.totalDisplay = money(total) + ' (' + days + ' day' + (days > 1 ? 's' : '') + ' @ ' + money(dailyRate) + '/day)';
    if (p.permitFee) notes.push('Temporary Zanzibar driving permit ($10–$' + p.permitFee + ') arranged on delivery.');
    if (svc.duration) notes.push('Duration: ' + svc.duration + '.');
    return finalize(base, lines, notes, flags, input);
  }

  // Per-person tours, experiences and packages.
  const tiers = parseTieredDisplay(p.tieredDisplay);
  const ladder = Array.isArray(p.groupLadder) && p.groupLadder.length
    ? p.groupLadder.find(function (g) { return adults >= g.minPax && adults <= g.maxPax; })
    : null;
  const chosen = ladder
    ? {
        tier: {
          label: ladder.label || adults + ' guests',
          options: [{ low: ladder.perPerson, high: ladder.perPerson, zone: 'any', label: ladder.label || adults + ' guests' }],
        },
        note: 'Published group-size ladder.',
      }
    : selectTier(tiers, adults, preference);
  const sharedMinimum = chosen.tier && chosen.tier.min != null
    ? chosen.tier.min
    : (CONFIG.sharedMinGuests || null);
  if (chosen.shared && svc.category === 'MAR' && sharedMinimum && adults < sharedMinimum) {
    lines.push({
      label: svc.name + ' — shared boat departure',
      low: null,
      high: null,
      note: 'Published shared departures start at ' + sharedMinimum + ' guests; a private departure is confirmed by our team.',
    });
    base.lines = lines;
    base.reasons.push('Party of ' + adults + ' is below the ' + sharedMinimum + '-guest minimum for the published shared boat rate; our team confirms a private departure.');
    return base;
  }
  const tier = chosen.tier;
  const option = tier ? selectOption(tier, input.pickupZone, preference) : null;
  const perLow = option ? option.low : p.min;
  const perHigh = option ? option.high : p.max;
  let tierLabel = tier ? tier.label : '';
  if (option && !option.multi) {
    const optionName = optionDisplayName(option);
    if (optionName && tierLabel.indexOf(optionName) < 0) {
      tierLabel = tierLabel ? tierLabel + ' — ' + optionName : optionName;
    }
  }
  if (option && option.multi) {
    const descriptions = tier.options.map(function (o) {
      const name = optionDisplayName(o);
      const tierPart = o.tierLabel && o.tierLabel !== tier.label ? o.tierLabel : '';
      const label = name || tierPart || (o.tierLabel || 'Published option');
      return label + ' ' + range(o.low, o.high) + ' pp';
    });
    notes.push('Published options: ' + descriptions.join('; ') + '. Exact rate is confirmed by group size, pickup zone and selected inclusions.');
  }

  const isSafari = svc.category === 'SAF';
  const childSplit = classifyChildren(children, input.childAges, isSafari);
  const adultEquiv = adults + childSplit.atAdultRate;
  const childRate = p.childRate;

  let subtotalLow = perLow * adultEquiv;
  let subtotalHigh = perHigh * adultEquiv;
  const childLow = childRate != null ? childRate * childSplit.atChildRate : 0;
  const childHigh = childLow;
  subtotalLow += childLow;
  subtotalHigh += childHigh;
  const priced = applySeason(subtotalLow, subtotalHigh, season, svc.type, svc.category);
  const seasonFactorLow = subtotalLow > 0 ? priced.low / subtotalLow : 1;
  const seasonFactorHigh = subtotalHigh > 0 ? priced.high / subtotalHigh : 1;

  lines.push({
    label: svc.name + ' — ' + adults + ' adult' + (adults > 1 ? 's' : '') + ' × ' + range(perLow, perHigh) + ' per person',
    low: Math.round(perLow * adults * seasonFactorLow),
    high: Math.round(perHigh * adults * seasonFactorHigh),
    note: tierLabel ? 'Published ' + tierLabel + ' rate.' : 'From the verified catalogue range (' + p.display + ' per person).',
  });

  if (childSplit.atAdultRate > 0) {
    lines.push({
      label: svc.name + ' — ' + childSplit.atAdultRate + ' child' + (childSplit.atAdultRate > 1 ? 'ren' : '') + ' at adult rate × ' + range(perLow, perHigh),
      low: Math.round(perLow * childSplit.atAdultRate * seasonFactorLow),
      high: Math.round(perHigh * childSplit.atAdultRate * seasonFactorHigh),
      note: isSafari ? 'Fly-in safari child rate applies to under-11s.' : 'Child rate applies to ages 6–14.',
    });
  }

  if (childSplit.atChildRate > 0) {
    if (childRate != null) {
      lines.push({
        label: svc.name + ' — ' + childSplit.atChildRate + ' child' + (childSplit.atChildRate > 1 ? 'ren' : '') + ' × ' + money(childRate) + ' per child',
        low: Math.round(childLow * seasonFactorLow),
        high: Math.round(childHigh * seasonFactorHigh),
        note: isSafari ? 'Published child rate (under 11).' : 'Published child rate (ages 6–14).',
      });
    } else {
      flags.push('child_pricing_on_request');
      notes.push('Child pricing for ' + childSplit.atChildRate + ' child' + (childSplit.atChildRate > 1 ? 'ren' : '') + ' is confirmed by our team (no published child rate for this service).');
    }
  }

  if (childSplit.free > 0) {
    lines.push({
      label: svc.name + ' — ' + childSplit.free + ' child' + (childSplit.free > 1 ? 'ren' : '') + ' under 6 free',
      low: 0,
      high: 0,
      note: svc.category === 'MAR'
        ? 'No tour charge; mandatory marine conservation fees may still apply and are confirmed by our team.'
        : 'No tour charge for under-6s.',
    });
    if (svc.category === 'MAR') {
      notes.push('Under-6 children are free for the boat seat on marine tours, but mandatory marine park fees still apply where required — our team confirms the fee.');
    }
  }

  if (chosen.note) notes.push(chosen.note);
  if (priced.note) notes.push(priced.note);
  if (isSafari && p.parkFeePerPersonPerDay != null) {
    const days = p.parkDays || 1;
    lines.push({
      label: 'Park fees — $' + p.parkFeePerPersonPerDay.toFixed(2) + ' × ' + days + ' day' + (days > 1 ? 's' : '') + ' × ' + adults + ' adult' + (adults > 1 ? 's' : ''),
      low: 0,
      high: 0,
      note: 'Included in the quoted rate; shown for transparency. Subject to TANAPA tariff changes.',
    });
  }
  if (isSafari) {
    const surcharge = CONFIG && CONFIG.paymentPolicy && CONFIG.paymentPolicy.flyInBalanceCardSurchargePercent;
    if (surcharge) notes.push('Balance paid by card directly to the supplier carries a ' + surcharge + '% surcharge; cash/bank transfer avoids it.');
  }

  base.status = 'quoted';
  base.basis = tier || ladder ? 'per_person_tier' : 'per_person';
  base.totalLow = priced.low;
  base.totalHigh = priced.high;
  base.totalDisplay = range(priced.low, priced.high) + (tierLabel ? ' (' + tierLabel + ')' : '');
  if (svc.duration) notes.push('Duration: ' + svc.duration + '.');
  return finalize(base, lines, notes, flags, input);
}

function finalize(base, lines, notes, flags, input) {
  const svc = getService(input.serviceSlug);
  if (svc && input.pickupZone && svc.type === 'tour') {
    if (svc.zones.length > 0 && !svc.zones.includes(input.pickupZone)) {
      flags.push('pickup_supplement_on_request');
      notes.push('Pickup from ' + zoneName(input.pickupZone) + ': our team confirms the exact supplement.');
    } else if (svc.zones.includes(input.pickupZone)) {
      notes.push('Departs from ' + zoneName(input.pickupZone) + ' — pickup is straightforward for you.');
    }
  }
  base.lines = lines;
  base.notes = notes;
  base.flags = flags;
  return base;
}

/**
 * Minimum profitable amount guardrail for manual staff quotes.
 * Published rates are assumed to carry at least CONFIG.minMarginPercent margin;
 * a quote below published / (1 + margin) needs an explicit owner override.
 */
function minimumProfitableAmount(publishedAmount, serviceSlug) {
  if (publishedAmount == null || !Number.isFinite(Number(publishedAmount))) return null;
  const margin = CONFIG && Number.isFinite(CONFIG.minMarginPercent) ? CONFIG.minMarginPercent : 15;
  const floor = Math.ceil(Number(publishedAmount) * 100 / (100 + margin));
  const svc = serviceSlug ? getService(serviceSlug) : null;
  const catalogueFloor = svc && svc.pricing && svc.pricing.min != null ? svc.pricing.min : null;
  return {
    amount: catalogueFloor != null ? Math.max(floor, catalogueFloor) : floor,
    publishedAmount: Number(publishedAmount),
    catalogueFloor,
    minMarginPercent: margin,
  };
}

function checkCustomQuote(serviceSlug, customAmountUsd, quote) {
  const amount = Number(customAmountUsd);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: 'invalid_amount' };
  const reference = quote && quote.totalLow != null ? quote.totalLow : null;
  if (reference == null) return { ok: true, amount, floor: null, belowFloor: false, minMarginPercent: CONFIG.minMarginPercent || 15 };
  const guard = minimumProfitableAmount(reference, serviceSlug);
  const belowFloor = amount < guard.amount;
  return {
    ok: !belowFloor,
    amount,
    publishedAmount: reference,
    floor: guard.amount,
    catalogueFloor: guard.catalogueFloor,
    minMarginPercent: guard.minMarginPercent,
    belowFloor,
  };
}

function quotePlan(serviceSlugs, adults, children, options) {
  const opts = options || {};
  const perService = [];
  let sumLow = 0;
  let sumHigh = 0;
  let allQuoted = true;
  for (const slug of serviceSlugs) {
    const q = getQuote(Object.assign({ serviceSlug: slug, adults, children }, opts));
    perService.push(q);
    if (q.status === 'quoted' && q.totalLow != null && q.totalHigh != null) {
      sumLow += q.totalLow;
      sumHigh += q.totalHigh;
    } else {
      allQuoted = false;
    }
  }
  return {
    ok: perService.length > 0,
    status: allQuoted ? 'quoted' : 'needs_team_confirmation',
    serviceSlug: serviceSlugs.join('+'),
    serviceName: serviceSlugs.length + '-day plan',
    serviceType: 'tour',
    currency: 'USD',
    basis: 'plan',
    totalLow: allQuoted ? sumLow : null,
    totalHigh: allQuoted ? sumHigh : null,
    totalDisplay: allQuoted ? range(sumLow, sumHigh) : 'partial — team confirms',
    lines: perService.map(function (q) {
      return { label: q.serviceName, low: q.totalLow, high: q.totalHigh, note: q.status === 'quoted' ? 'Verified catalogue rate.' : 'Rate on request.' };
    }),
    includes: [],
    notes: ['Each day is priced from the published catalogue rate; our team confirms the final total, dates and pickup windows.', 'Accommodation is excluded unless selected — we never quote hotel prices.'],
    flags: [],
    reasons: allQuoted ? [] : ['At least one item is priced on request — our team confirms the full plan.'],
    catalogueVersion: CATALOGUE_VERSION,
    perService: perService,
  };
}

module.exports = {
  getQuote,
  quotePlan,
  parseTieredDisplay,
  selectTier,
  seasonForDate,
  minimumProfitableAmount,
  checkCustomQuote,
};
