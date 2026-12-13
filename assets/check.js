import { check } from './visahound-check.js';

// ISO 3166-1 alpha-2, plus Kosovo. Intl supplies the English display names.
const codes = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT
BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH
ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT
HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS
LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI
NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG
SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG
UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW`.split(/\s+/);
const region = new Intl.DisplayNames(['en'], { type: 'region' });
const countryName = code => region.of(code);
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

function answer(result) {
  // Some verdicts, such as no viable route by the move date, have no fee or path.
  if (!result.path || result.feesUsd == null) return result.verdict;
  const lines = [`${result.path} for ${result.who}.`];
  if (result.spouseWorks === 'on-arrival') lines.push('Your spouse works from day one.');
  if (result.spouseWorks === 'no') lines.push("Your spouse can't work on this one.");
  lines.push(`About ${usd.format(result.feesUsd)} in government fees.`);
  if (result.catch) lines.push(result.catch);
  return lines.join(' ');
}

export function bindCheck(page, evaluate = check) {
  const get = id => page.getElementById(id);
  const form = get('check-form');
  const button = get('check-visa');
  const box = get('check-answer');
  const status = get('check-status');
  const full = get('full-plan');
  const prompt = get('plan-prompt');
  const countries = codes.map(code => [code, countryName(code)]).sort((a, b) => a[1].localeCompare(b[1], 'en'));
  for (const id of ['nationality', 'cofounder']) {
    const select = get(id);
    for (const [code, name] of countries) select.add(new Option(name, code));
    if (id === 'nationality') select.value = 'NO';
    const showSelection = () => { get(id + '-text').textContent = select.selectedOptions[0].text; };
    select.addEventListener('input', showSelection);
    showSelection();
  }
  const year = new Date().getUTCFullYear();
  const moveYear = get('move-year');
  for (let offset = 0; offset <= 5; offset++) {
    const value = String(year + offset);
    moveYear.add(new Option(value, value));
  }
  moveYear.value = String(year + 1);

  function clear() {
    box.hidden = true;
    full.hidden = true;
    status.textContent = '';
    button.textContent = 'Check my visa';
  }
  form.addEventListener('input', clear);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    full.hidden = true;
    box.hidden = false;
    status.textContent = 'Checking the rules…';
    try {
      // Let the browser paint the checking state before the local calculation.
      await new Promise(resolve => setTimeout(resolve, 0));
      const result = evaluate({
        nationality: get('nationality').value,
        coFounderNationality: get('cofounder').value || null,
        spouse: get('spouse').value === 'yes',
        children: get('child-count').valueAsNumber,
        moveYear: Number(moveYear.value),
      }, new Date());
      box.hidden = false;
      button.textContent = 'Check my visa';
      // Missing fee data can also set unknownCountry on a conditional route.
      if (result.outcome === 'depends' && result.decisiveQuestion) {
        status.textContent = result.decisiveQuestion;
        prompt.textContent = 'Answer it in your AI.';
      } else if (result.unknownCountry) {
        status.textContent = `We couldn't read ${countryName(result.unknownCountry)}. Try the English name.`;
        return;
      } else {
        status.textContent = answer(result);
        prompt.textContent = 'The full plan lives in your AI.';
      }
      full.hidden = false;
    } catch {
      box.hidden = false;
      status.textContent = 'Something went wrong. Your answers are still here.';
      button.textContent = 'Try again';
    } finally {
      button.disabled = false;
      status.focus({ preventScroll: true });
    }
  });
}

if (typeof document !== 'undefined') bindCheck(document);
