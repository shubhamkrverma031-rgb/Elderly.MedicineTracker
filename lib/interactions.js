const ALIASES = {
  paracetamol: ['paracetamol', 'acetaminophen', 'dolo', 'crocin', 'calpol', 'pacimol', 'febrex'],
  warfarin: ['warfarin', 'warf', 'coumadin', 'uniwarfin'],
  ibuprofen: ['ibuprofen', 'brufen', 'ibugesic', 'combiflam'],
  diclofenac: ['diclofenac', 'voveran', 'dynapar'],
  naproxen: ['naproxen', 'naprosyn'],
  aspirin: ['aspirin', 'ecosprin', 'disprin', 'loprin', 'acetylsalicylic acid'],
  clopidogrel: ['clopidogrel', 'clopitab', 'plavix', 'deplatt'],
  apixaban: ['apixaban', 'eliquis'],
  rivaroxaban: ['rivaroxaban', 'xarelto'],
  dabigatran: ['dabigatran', 'pradaxa'],
  omeprazole: ['omeprazole', 'omez'],
  esomeprazole: ['esomeprazole', 'nexium'],
  amlodipine: ['amlodipine', 'amlong', 'amlip', 'amlokind'],
  simvastatin: ['simvastatin', 'zocor'],
  atorvastatin: ['atorvastatin', 'atorva', 'atorlip', 'lipitor'],
  metformin: ['metformin', 'glycomet', 'glyciphage', 'obimet'],
  alcohol: ['alcohol', 'ethanol'],
  lisinopril: ['lisinopril'],
  enalapril: ['enalapril'],
  ramipril: ['ramipril', 'cardace'],
  perindopril: ['perindopril'],
  telmisartan: ['telmisartan', 'telma'],
  losartan: ['losartan', 'losar', 'repace'],
  potassium: ['potassium', 'potassium chloride', 'potassium supplement', 'kcl'],
  spironolactone: ['spironolactone', 'aldactone'],
  trimethoprim: ['trimethoprim', 'co-trimoxazole', 'trimethoprim sulfamethoxazole'],
  digoxin: ['digoxin', 'lanoxin'],
  amiodarone: ['amiodarone', 'cordarone'],
  verapamil: ['verapamil', 'calaptin'],
  clarithromycin: ['clarithromycin', 'claribid'],
  lithium: ['lithium', 'lithosun'],
  hydrochlorothiazide: ['hydrochlorothiazide', 'hctz'],
  nitroglycerin: ['nitroglycerin', 'nitroglycerine', 'glyceryl trinitrate', 'isosorbide'],
  sertraline: ['sertraline', 'zoloft'],
  fluoxetine: ['fluoxetine', 'prozac'],
  citalopram: ['citalopram', 'celexa'],
  escitalopram: ['escitalopram', 'cipralex']
};

const RULES = [
  ['warfarin-ibuprofen', 'warfarin', 'ibuprofen', 'high', 'Warfarin with ibuprofen can greatly increase bleeding risk. Ask your doctor or pharmacist before combining them.'],
  ['warfarin-diclofenac', 'warfarin', 'diclofenac', 'high', 'Warfarin with diclofenac can greatly increase bleeding risk. Ask your doctor or pharmacist before combining them.'],
  ['warfarin-naproxen', 'warfarin', 'naproxen', 'high', 'Warfarin with naproxen can greatly increase bleeding risk. Ask your doctor or pharmacist before combining them.'],
  ['warfarin-aspirin', 'warfarin', 'aspirin', 'high', 'Warfarin and aspirin both affect clotting and can increase bleeding risk. Confirm this combination with your doctor.'],
  ['warfarin-clopidogrel', 'warfarin', 'clopidogrel', 'high', 'Warfarin and clopidogrel together can increase serious bleeding risk. This combination needs clinician supervision.'],
  ['apixaban-ibuprofen', 'apixaban', 'ibuprofen', 'high', 'Apixaban with ibuprofen can increase bleeding risk. Ask your doctor or pharmacist about a safer pain option.'],
  ['rivaroxaban-ibuprofen', 'rivaroxaban', 'ibuprofen', 'high', 'Rivaroxaban with ibuprofen can increase bleeding risk. Ask your doctor or pharmacist about a safer pain option.'],
  ['dabigatran-ibuprofen', 'dabigatran', 'ibuprofen', 'high', 'Dabigatran with ibuprofen can increase bleeding risk. Ask your doctor or pharmacist about a safer pain option.'],
  ['aspirin-ibuprofen', 'aspirin', 'ibuprofen', 'moderate', 'Ibuprofen may irritate the stomach and can interfere with low-dose aspirin. Check with your pharmacist before using both.'],
  ['aspirin-naproxen', 'aspirin', 'naproxen', 'moderate', 'Naproxen with aspirin may increase stomach irritation and bleeding. Check with your pharmacist before using both.'],
  ['clopidogrel-omeprazole', 'clopidogrel', 'omeprazole', 'moderate', 'Omeprazole may reduce how well clopidogrel works for some people. Ask your doctor or pharmacist to review this combination.'],
  ['clopidogrel-esomeprazole', 'clopidogrel', 'esomeprazole', 'moderate', 'Esomeprazole may reduce how well clopidogrel works for some people. Ask your doctor or pharmacist to review this combination.'],
  ['amlodipine-simvastatin', 'amlodipine', 'simvastatin', 'moderate', 'Amlodipine can increase simvastatin exposure. Ask your prescriber or pharmacist to check the dose.'],
  ['metformin-alcohol', 'metformin', 'alcohol', 'moderate', 'Alcohol with metformin can increase side-effect risks, including low blood sugar or a rare serious reaction. Ask your clinician for personal guidance.'],
  ['lisinopril-potassium', 'lisinopril', 'potassium', 'high', 'Lisinopril with potassium supplements can raise blood potassium to unsafe levels. Check with your doctor before combining them.'],
  ['enalapril-potassium', 'enalapril', 'potassium', 'high', 'Enalapril with potassium supplements can raise blood potassium to unsafe levels. Check with your doctor before combining them.'],
  ['ramipril-potassium', 'ramipril', 'potassium', 'high', 'Ramipril with potassium supplements can raise blood potassium to unsafe levels. Check with your doctor before combining them.'],
  ['perindopril-potassium', 'perindopril', 'potassium', 'high', 'Perindopril with potassium supplements can raise blood potassium to unsafe levels. Check with your doctor before combining them.'],
  ['losartan-potassium', 'losartan', 'potassium', 'high', 'Losartan with potassium supplements can raise blood potassium to unsafe levels. Check with your doctor before combining them.'],
  ['telmisartan-potassium', 'telmisartan', 'potassium', 'high', 'Telmisartan with potassium supplements can raise blood potassium to unsafe levels. Check with your doctor before combining them.'],
  ['lisinopril-ibuprofen', 'lisinopril', 'ibuprofen', 'moderate', 'Ibuprofen with lisinopril may affect kidney function and blood pressure. Check with your doctor or pharmacist.'],
  ['enalapril-diclofenac', 'enalapril', 'diclofenac', 'moderate', 'Diclofenac with enalapril may affect kidney function and blood pressure. Check with your doctor or pharmacist.'],
  ['ramipril-naproxen', 'ramipril', 'naproxen', 'moderate', 'Naproxen with ramipril may affect kidney function and blood pressure. Check with your doctor or pharmacist.'],
  ['losartan-ibuprofen', 'losartan', 'ibuprofen', 'moderate', 'Ibuprofen with losartan may affect kidney function and blood pressure. Check with your doctor or pharmacist.'],
  ['telmisartan-ibuprofen', 'telmisartan', 'ibuprofen', 'moderate', 'Ibuprofen with telmisartan may affect kidney function and blood pressure. Check with your doctor or pharmacist.'],
  ['spironolactone-lisinopril', 'spironolactone', 'lisinopril', 'high', 'Spironolactone with lisinopril can raise blood potassium and affect kidney function. Check with your doctor.'],
  ['spironolactone-losartan', 'spironolactone', 'losartan', 'high', 'Spironolactone with losartan can raise blood potassium and affect kidney function. Check with your doctor.'],
  ['trimethoprim-spironolactone', 'trimethoprim', 'spironolactone', 'high', 'Trimethoprim with spironolactone can raise blood potassium to unsafe levels. Contact your prescriber or pharmacist.'],
  ['digoxin-amiodarone', 'digoxin', 'amiodarone', 'high', 'Amiodarone can raise digoxin levels and may cause serious side effects. Ask your doctor or pharmacist to review this combination.'],
  ['digoxin-verapamil', 'digoxin', 'verapamil', 'moderate', 'Verapamil can raise digoxin levels and affect heart rate. Ask your doctor or pharmacist to review this combination.'],
  ['simvastatin-clarithromycin', 'simvastatin', 'clarithromycin', 'high', 'Clarithromycin with simvastatin can cause serious muscle injury. Contact your doctor or pharmacist promptly for advice.'],
  ['atorvastatin-clarithromycin', 'atorvastatin', 'clarithromycin', 'moderate', 'Clarithromycin may raise atorvastatin levels and muscle side-effect risk. Ask your doctor or pharmacist to review this combination.'],
  ['lithium-ibuprofen', 'lithium', 'ibuprofen', 'high', 'Ibuprofen can raise lithium levels to a harmful range. Ask your doctor or pharmacist before using both.'],
  ['lithium-lisinopril', 'lithium', 'lisinopril', 'high', 'Lisinopril can raise lithium levels to a harmful range. Ask your doctor or pharmacist to review this combination.'],
  ['lithium-hydrochlorothiazide', 'lithium', 'hydrochlorothiazide', 'high', 'Hydrochlorothiazide can raise lithium levels to a harmful range. Ask your doctor or pharmacist to review this combination.'],
  ['sildenafil-nitroglycerin', 'sildenafil', 'nitroglycerin', 'high', 'Sildenafil with nitrate medicines can cause a dangerous drop in blood pressure. Do not combine without urgent medical guidance.'],
  ['sertraline-ibuprofen', 'sertraline', 'ibuprofen', 'moderate', 'Sertraline with ibuprofen may increase bleeding risk. Ask your doctor or pharmacist to review this combination.'],
  ['fluoxetine-ibuprofen', 'fluoxetine', 'ibuprofen', 'moderate', 'Fluoxetine with ibuprofen may increase bleeding risk. Ask your doctor or pharmacist to review this combination.'],
  ['citalopram-ibuprofen', 'citalopram', 'ibuprofen', 'moderate', 'Citalopram with ibuprofen may increase bleeding risk. Ask your doctor or pharmacist to review this combination.'],
  ['escitalopram-ibuprofen', 'escitalopram', 'ibuprofen', 'moderate', 'Escitalopram with ibuprofen may increase bleeding risk. Ask your doctor or pharmacist to review this combination.']
].map(([id, first, second, severity, message]) => ({ id, first, second, severity, message }));

const ALIAS_LOOKUP = Object.entries(ALIASES).flatMap(([ingredient, aliases]) =>
  aliases.map((alias) => [normalize(alias), ingredient])
).sort((a, b) => b[0].length - a[0].length);

function normalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function extractIngredients(medicine) {
  const text = normalize([
    medicine.generic_salt,
    medicine.salt,
    medicine.brand_name,
    medicine.name
  ].filter(Boolean).join(' '));
  const padded = ' ' + text + ' ';
  return [...new Set(ALIAS_LOOKUP
    .filter(([alias]) => padded.includes(' ' + alias + ' '))
    .map(([, ingredient]) => ingredient))];
}

function displayName(medicine) {
  return String(medicine.brand_name || medicine.name || medicine.generic_salt || medicine.salt || 'Medicine').trim().slice(0, 120);
}

function warning(id, severity, title, msg, medicines) {
  return {
    id,
    severity,
    cls: severity === 'high' ? 'w-high' : 'w-caution',
    icon: '#i-alert',
    title: (severity === 'high' ? 'High risk: ' : 'Caution: ') + title,
    msg,
    medicines
  };
}

function checkInteractions(incomingMedicines, activeMedicines) {
  const incoming = Array.isArray(incomingMedicines) ? incomingMedicines : [];
  const active = Array.isArray(activeMedicines) ? activeMedicines : [];
  const medicines = [...active, ...incoming].filter((medicine) => medicine && typeof medicine === 'object')
    .map((medicine) => ({
      name: displayName(medicine),
      ingredients: extractIngredients(medicine),
      brandKey: normalize(displayName(medicine))
    }));
  const warnings = [];
  const duplicateGroups = new Map();

  medicines.forEach((medicine) => medicine.ingredients.forEach((ingredient) => {
    const group = duplicateGroups.get(ingredient) || [];
    group.push(medicine);
    duplicateGroups.set(ingredient, group);
  }));
  duplicateGroups.forEach((group, ingredient) => {
    const brands = [...new Set(group.map((medicine) => medicine.brandKey))];
    if (brands.length < 2) return;
    const names = [...new Set(group.map((medicine) => medicine.name))];
    const severity = ingredient === 'paracetamol' ? 'high' : 'moderate';
    warnings.push(warning(
      'duplicate-' + ingredient,
      severity,
      ingredient === 'paracetamol' ? 'Possible duplicate paracetamol' : 'Possible duplicate active ingredient',
      names.join(' and ') + ' may contain the same active ingredient (' + ingredient + '). Taking different brands together can lead to an accidental double dose. Ask your pharmacist to check.',
      names
    ));
  });

  const emitted = new Set();
  for (let i = 0; i < medicines.length; i++) {
    for (let j = i + 1; j < medicines.length; j++) {
      const first = medicines[i];
      const second = medicines[j];
      if (first.brandKey === second.brandKey) continue;
      for (const rule of RULES) {
        const forward = first.ingredients.includes(rule.first) && second.ingredients.includes(rule.second);
        const reverse = first.ingredients.includes(rule.second) && second.ingredients.includes(rule.first);
        if (!forward && !reverse) continue;
        const names = [first.name, second.name].sort();
        const key = rule.id + ':' + names.map(normalize).join('|');
        if (emitted.has(key)) continue;
        emitted.add(key);
        warnings.push(warning(key, rule.severity, names.join(' with '), rule.message, names));
      }
    }
  }

  const severityOrder = { high: 0, moderate: 1 };
  return warnings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

module.exports = { checkInteractions };
