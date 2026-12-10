/**
 * Universal All-Hazards Knowledge & Corrected Playbooks
 * Covers 18 disaster types with Before / During / After phases,
 * IMD 4-tier (Green / Yellow / Orange / Red) intensity checklists,
 * Pre-Outage Prep & Valuables Checklist, and strict safety corrections.
 */

export const PRE_OUTAGE_PREP_CHECKLIST = [
  'Charge all phones, power banks, and rechargeable torches to 100%.',
  'Fill clean drinking water in covered containers (minimum 3L per person/day for 3 days).',
  'Move valuables, Aadhaar/IDs, land/insurance papers, and essential medicines to the 1st floor or highest shelf inside sealed waterproof pouches.',
  'Download offline maps/dossiers and note 112 + local control room numbers on paper.',
  'Keep an emergency go-bag ready: whistle, N95/FFP2 masks, dry rations, ORS packets, flashlight, and spare cash.'
];

export const SAFETY_CORRECTIONS = {
  smoke: 'Only N95/FFP2 masks help filter fine smoke particulates; a wet cloth is a last resort for coarse dust only and NEVER filters toxic smoke or chemical fumes.',
  earthquakeShutoff: 'Turn off gas/electricity ONLY after shaking stops, ONLY if gas is smelled or structural damage is visible, and NEVER while standing in water.',
  floodBreaker: 'Turn off the main electrical breaker ONLY if it can be reached while standing completely dry—never step into water to reach a switchboard.',
  tsunami: 'Primary action is moving inland and uphill immediately; vertical evacuation to an upper concrete floor is a fallback ONLY when high ground is unreachable.',
  chemical: 'Decide between shelter-in-place (seal doors/windows, shut off AC/ventilation) vs. evacuate (move crosswind/upwind perpendicular to the plume) based on plume direction and official advisories.'
};

export const DISASTER_PLAYBOOKS = [
  {
    id: 'flood',
    name: 'Floods & Urban Waterlogging',
    category: 'Hydro-Meteorological',
    criticalRule: SAFETY_CORRECTIONS.floodBreaker,
    before: [
      'Move vehicles to higher ground and clear rooftop/balcony drains.',
      'Move IDs, medicines, and valuables to the 1st floor in waterproof pouches.',
      'Turn off the main breaker ONLY if it can be reached while completely dry.'
    ],
    during: [
      'Never walk, swim, or drive through moving floodwater (15 cm can knock you down; 30 cm can float a car).',
      'Stay away from submerged electric poles, transformers, and open manholes.',
      'Move to the 1st floor or roof if water enters; signal with bright cloth or whistle.'
    ],
    after: [
      'Boil or chlorinate drinking water; watch for cholera, dengue, and leptospirosis.',
      'Do not turn power back on until an electrician inspects wet wiring.',
      'Document structural damage with timestamped photos before cleanup.'
    ],
    intensityChecklists: {
      GREEN: ['Monitor IMD/CWC bulletins and inspect household drains.'],
      YELLOW: ['Charge devices, fill drinking water, and secure ground-floor electronics.'],
      ORANGE: ['Move documents/medicines to 1st floor; avoid underpasses and riverbanks.'],
      RED: ['Evacuate low-lying areas immediately to designated high-ground shelters; call 112 if trapped.']
    }
  },
  {
    id: 'cyclone',
    name: 'Cyclones & Severe Storms',
    category: 'Hydro-Meteorological',
    criticalRule: 'Stay indoors away from glass windows during the eye of the storm—winds reverse violently after the calm eye passes.',
    before: [
      'Trim weak tree branches, secure tin sheets/loose objects, and board/tape glass.',
      'Complete pre-outage prep: charge power banks, store 72h water and dry food.'
    ],
    during: [
      'Shelter in an interior room on the lower/strongest floor away from windows.',
      'Unplug non-essential appliances; listen to battery radio or cached advisories.'
    ],
    after: [
      'Avoid downed power lines and flooded roads; watch for snakes displaced by storm surge.',
      'Wait for official all-clear before returning to coastal zones.'
    ],
    intensityChecklists: {
      GREEN: ['Check emergency kit and battery torches.'],
      YELLOW: ['Fishermen/coastal vessels return to harbor; secure outdoor items.'],
      ORANGE: ['Evacuate kutcha/coastal houses to cyclone shelters before gale winds begin.'],
      RED: ['Total shelter-in-place or mandatory evacuation complete; stay clear of surge zones.']
    }
  },
  {
    id: 'earthquake',
    name: 'Earthquakes',
    category: 'Geological',
    criticalRule: SAFETY_CORRECTIONS.earthquakeShutoff,
    before: [
      'Anchor tall shelves, water heaters, and heavy mirrors to wall studs.',
      'Identify safe spots: under sturdy tables or against interior load-bearing walls.'
    ],
    during: [
      'DROP, COVER, and HOLD ON until shaking stops completely.',
      'Do NOT use elevators; if outdoors, move away from buildings, glass, and power lines.'
    ],
    after: [
      'Turn off gas/electricity ONLY after shaking stops, ONLY if gas is smelled or damage is visible, and NEVER while standing in water.',
      'Expect aftershocks; evacuate damaged buildings via stairs.'
    ],
    intensityChecklists: {
      GREEN: ['Review family meeting point and anchor heavy furniture.'],
      YELLOW: ['Keep shoes and flashlight beside bed.'],
      ORANGE: ['Inspect cracks after tremors; prepare go-bag near exit.'],
      RED: ['Evacuate unsafe structures immediately; watch for aftershocks and tsunami if coastal.']
    }
  },
  {
    id: 'landslide',
    name: 'Landslides',
    category: 'Geological',
    criticalRule: 'Listen for cracking trees, boulders knocking, or sudden muddy/disappearing stream water—evacuate uphill/sideways immediately.',
    before: [
      'Avoid building or sheltering at the base of steep slopes or drainage gullies.',
      'Watch for tilting poles, widening ground cracks, or jammed doors.'
    ],
    during: [
      'Move perpendicular to the slide path toward higher, stable ground.',
      'If unable to escape, curl into a tight ball and protect your head.'
    ],
    after: [
      'Stay away from the slide area—secondary slides often follow.',
      'Report broken gas, water, or power lines to 112.'
    ],
    intensityChecklists: {
      GREEN: ['Inspect hillside retaining walls and drainage channels.'],
      YELLOW: ['Monitor soil saturation during continuous rain.'],
      ORANGE: ['Relocate from steep-slope homes to community shelters.'],
      RED: ['Immediate evacuation from mapped landslide-prone slopes.']
    }
  },
  {
    id: 'wildfire',
    name: 'Wildfires',
    category: 'Environmental',
    criticalRule: SAFETY_CORRECTIONS.smoke,
    before: [
      'Clear dry leaves and brush within 10 meters of structures.',
      'Keep N95/FFP2 masks and goggles in your go-bag.'
    ],
    during: [
      'Wear an N95/FFP2 mask for smoke (a wet cloth is a last resort for dust only and never filters toxic smoke).',
      'Evacuate early along clear roads; close all vents and windows if temporarily sheltering.'
    ],
    after: [
      'Watch for hot embers and weakened trees; wear boots and gloves.',
      'Check air quality before removing N95/FFP2 masks.'
    ],
    intensityChecklists: {
      GREEN: ['Clear dry brush around perimeter.'],
      YELLOW: ['Prepare go-bags and N95/FFP2 masks.'],
      ORANGE: ['Evacuate livestock and vulnerable residents.'],
      RED: ['Mandatory evacuation away from fire front; call 101/112 if trapped.']
    }
  },
  {
    id: 'heatwave',
    name: 'Heatwaves',
    category: 'Hydro-Meteorological',
    criticalRule: 'Never leave children, elderly, or pets in parked vehicles even for 2 minutes.',
    before: [
      'Stock ORS, buttermilk/lemon water, and shade curtains.',
      'Schedule outdoor labor before 10:00 AM or after 4:30 PM.'
    ],
    during: [
      'Drink water every 20–30 minutes even if not thirsty; wear light cotton clothing.',
      'Cool heatstroke victims immediately with wet cloths/ice packs at neck, armpits, and groin.'
    ],
    after: [
      'Check on elderly neighbors living alone.',
      'Monitor for dehydration and heat exhaustion symptoms.'
    ],
    intensityChecklists: {
      GREEN: ['Hydrate regularly and check cooling fans.'],
      YELLOW: ['Avoid peak afternoon sun (12:00–15:00).'],
      ORANGE: ['Suspend strenuous outdoor work; open public cooling centers.'],
      RED: ['Heat emergency: stay indoors/cooled, monitor vulnerable groups closely.']
    }
  },
  {
    id: 'tsunami',
    name: 'Tsunamis',
    category: 'Geological / Marine',
    criticalRule: SAFETY_CORRECTIONS.tsunami,
    before: [
      'Know the nearest high ground (>30m elevation or >2 km inland) from your coastal stay.',
      'Recognize natural warnings: strong coastal earthquake, roaring ocean sound, or sudden sea withdrawal.'
    ],
    during: [
      'Move inland and uphill immediately on foot—do not wait for sirens or drive into gridlock.',
      'Use vertical evacuation (3rd floor+ of reinforced concrete building) ONLY as a fallback when high ground is unreachable.'
    ],
    after: [
      'Stay on high ground—tsunami waves arrive in multiple surges over hours.',
      'Wait for official INCOIS/SDMA all-clear.'
    ],
    intensityChecklists: {
      GREEN: ['Identify inland uphill routes at coastal locations.'],
      YELLOW: ['Advisory: stay off beaches and harbors.'],
      ORANGE: ['Watch: prepare immediate inland movement.'],
      RED: ['Warning: move inland and uphill immediately!']
    }
  },
  {
    id: 'chemical',
    name: 'Industrial / Chemical / Gas Leaks',
    category: 'Technological / Hazmat',
    criticalRule: SAFETY_CORRECTIONS.chemical,
    before: [
      'Know nearby industrial plants and wind direction patterns.',
      'Keep plastic sheeting, duct tape, and N95/FFP2 masks accessible.'
    ],
    during: [
      'Check plume/wind context: if told to shelter-in-place, go indoors, shut off AC/fans, and seal doors/windows with wet towels/tape.',
      'If told to evacuate, move crosswind or upwind—never downwind—and cover nose/mouth (N95/FFP2; wet cloth only for coarse particulates, not toxic gas).'
    ],
    after: [
      'Decontaminate skin/eyes with clean running water for 15 minutes if exposed.',
      'Do not consume open food or water from the affected zone until cleared.'
    ],
    intensityChecklists: {
      GREEN: ['Verify local hazmat siren/alert channels.'],
      YELLOW: ['Close windows if industrial odor is reported nearby.'],
      ORANGE: ['Activate shelter-in-place or crosswind evacuation per official directive.'],
      RED: ['Immediate crosswind/upwind evacuation or sealed shelter-in-place; call 112.']
    }
  },
  {
    id: 'lightning',
    name: 'Lightning',
    category: 'Hydro-Meteorological',
    criticalRule: '30-30 Rule: If thunder follows lightning within 30 seconds, shelter inside a grounded building or hard-top vehicle immediately.',
    before: ['Unplug sensitive electronics before storms arrive.'],
    during: [
      'Avoid open fields, tall isolated trees, metal fences, and water bodies.',
      'Stay inside for 30 minutes after the last thunder.'
    ],
    after: ['Call 112/108 for lightning strike victims—they do not carry an electrical charge; start CPR if unresponsive.'],
    intensityChecklists: {
      GREEN: ['Monitor thunderstorm forecasts.'],
      YELLOW: ['Move outdoor workers indoors at first thunder.'],
      ORANGE: ['Suspend all outdoor sports/farming; unplug appliances.'],
      RED: ['Severe lightning squall: remain indoors away from plumbing and wired phones.']
    }
  },
  {
    id: 'coldwave',
    name: 'Cold Wave',
    category: 'Hydro-Meteorological',
    criticalRule: 'Never burn charcoal or coal indoors without ventilation—carbon monoxide kills silently.',
    before: ['Insulate windows/doors and stock warm layers and blankets.'],
    during: ['Layer clothing; keep head, hands, and feet dry and covered; check on homeless/elderly.'],
    after: ['Warm hypothermia victims gradually—never rub frostbitten skin.'],
    intensityChecklists: {
      GREEN: ['Check winter clothing and blankets.'],
      YELLOW: ['Limit late-night/early-morning exposure.'],
      ORANGE: ['Open night shelters for unhoused populations.'],
      RED: ['Severe cold emergency: continuous shelter and warm meal distribution.']
    }
  },
  {
    id: 'cloudburst',
    name: 'Cloudburst',
    category: 'Hydro-Meteorological',
    criticalRule: 'Sudden intense rain (>100mm/hr) triggers instant flash floods and debris flows—abandon basements and streambeds immediately.',
    before: ['Avoid camping or parking near dry mountain nullahs/streams.'],
    during: ['Climb to high ground immediately; do not attempt to cross surging culverts.'],
    after: ['Watch for delayed slope failures and contaminated water.'],
    intensityChecklists: {
      GREEN: ['Monitor IMD Doppler radar updates.'],
      YELLOW: ['Avoid mountain streams and underpasses.'],
      ORANGE: ['Evacuate low-lying nullah banks.'],
      RED: ['Flash-flood emergency: seek immediate high elevation.']
    }
  },
  {
    id: 'drought',
    name: 'Drought',
    category: 'Hydro-Meteorological',
    criticalRule: 'Prioritize safe drinking water and hygiene over non-essential use; prevent waterborne illness from stagnant sources.',
    before: ['Implement rainwater harvesting and store emergency potable water.'],
    during: ['Use tanker/community distribution fairly; boil/filter questionable water.'],
    after: ['Support soil/groundwater recharge and monitor crop/livestock health.'],
    intensityChecklists: {
      GREEN: ['Audit household water leaks.'],
      YELLOW: ['Practice water conservation.'],
      ORANGE: ['Activate municipal water rationing and tanker schedules.'],
      RED: ['Emergency water & fodder relief deployment.']
    }
  },
  {
    id: 'dambreak',
    name: 'Dam Break / GLOF',
    category: 'Hydrological',
    criticalRule: 'A dam breach or Glacial Lake Outburst Flood (GLOF) arrives as a fast wall of water—move vertically uphill immediately.',
    before: ['Know downstream inundation maps and uphill assembly points.'],
    during: ['Run perpendicular to the valley floor to the highest ridge; abandon vehicles if traffic stalls.'],
    after: ['Do not return to valley floors until authorities inspect upstream structures.'],
    intensityChecklists: {
      GREEN: ['Monitor CWC reservoir inflow bulletins.'],
      YELLOW: ['Alert downstream riverine settlements.'],
      ORANGE: ['Pre-emptive evacuation of riverbank wards.'],
      RED: ['Immediate uphill evacuation—wall of water imminent.']
    }
  },
  {
    id: 'urbanfire',
    name: 'Urban Fire',
    category: 'Technological / Urban',
    criticalRule: SAFETY_CORRECTIONS.smoke,
    before: ['Keep exits unblocked, know two escape routes, and maintain ABC fire extinguishers.'],
    during: [
      'Crawl low under smoke where air is cleaner; wear N95/FFP2 if available (a wet cloth is a last resort for dust only, never toxic smoke).',
      'Test closed doors with the back of your hand before opening; NEVER use elevators.'
    ],
    after: ['Do not re-enter until Fire Services (101) declares the building safe.'],
    intensityChecklists: {
      GREEN: ['Check smoke alarms and clear stairwells.'],
      YELLOW: ['Verify fire extinguisher pressure.'],
      ORANGE: ['Evacuate adjacent floors if smoke spreads.'],
      RED: ['Full building evacuation via stairs; call 101/112.']
    }
  },
  {
    id: 'collapse',
    name: 'Building Collapse',
    category: 'Structural',
    criticalRule: 'If trapped under debris, cover mouth against dust, tap on pipes/walls instead of shouting continuously to conserve oxygen.',
    before: ['Report deep structural cracks, tilting columns, or basement water seepage immediately.'],
    during: ['Drop beside sturdy furniture (triangle/void space) or exit rapidly if safe; stay clear of falling glass.'],
    after: ['Do not enter collapsed structures—let trained NDRF/fire teams shore debris; watch for crush injury when lifting victims.'],
    intensityChecklists: {
      GREEN: ['Inspect older buildings during monsoon.'],
      YELLOW: ['Restrict access to visibly cracked wings.'],
      ORANGE: ['Evacuate unsafe structure immediately.'],
      RED: ['Collapse rescue: call 112/NDRF, keep bystanders clear, log trapped count.']
    }
  },
  {
    id: 'stampede',
    name: 'Stampede / Crowd Crush',
    category: 'Mass Gathering',
    criticalRule: 'Keep hands up in front of your chest like a boxer to protect ribs and lungs; move diagonally toward the edge of the crowd.',
    before: ['Identify all exits upon entering stadiums, stations, or religious gatherings.'],
    during: [
      'Do NOT push against the crowd flow; stay on your feet—if you fall, curl on your side protecting your head.',
      'Step diagonally outward toward walls/barriers to exit the crush.'
    ],
    after: ['Move to open air, check for breathing/crush injuries, and reunite at pre-set family points.'],
    intensityChecklists: {
      GREEN: ['Note venue exits and medical posts.'],
      YELLOW: ['Avoid bottlenecked corridors and stairs.'],
      ORANGE: ['Step aside from dense surges immediately.'],
      RED: ['Crowd crush active: protect chest, move diagonally to perimeter, call 112.']
    }
  },
  {
    id: 'epidemic',
    name: 'Epidemic Outbreak',
    category: 'Public Health',
    criticalRule: 'Isolate symptomatic cases early, use boiled/chlorinated water, and follow verified MoHFW/WHO guidance—ignore unverified cures.',
    before: ['Maintain hygiene kits, ORS, soap, and N95/FFP2 masks.'],
    during: ['Seek medical testing early; prevent mosquito breeding (dengue) and contaminated water exposure (cholera/leptospirosis).'],
    after: ['Disinfect surfaces and complete prescribed courses.'],
    intensityChecklists: {
      GREEN: ['Standard handwashing and safe water storage.'],
      YELLOW: ['Monitor local health advisories for fever clusters.'],
      ORANGE: ['Masking in crowded clinics; vector control drives.'],
      RED: ['Outbreak protocol: triage isolation, ORS/medical supply surge.']
    }
  },
  {
    id: 'radiological',
    name: 'Radiological Incident',
    category: 'CBRN',
    criticalRule: 'Time, Distance, Shielding: get inside a thick-walled concrete building, remove outer clothes (bag them), and shower without scrubbing skin.',
    before: ['Know official AERB/NDMA broadcast channels.'],
    during: [
      'Shelter inside central/basement concrete rooms; shut off HVAC/fans.',
      'Do NOT take potassium iodide (KI) unless explicitly instructed by health authorities.'
    ],
    after: ['Consume only sealed food/water until radiation monitoring clears local supplies.'],
    intensityChecklists: {
      GREEN: ['Monitor official NDMA/AERB notices.'],
      YELLOW: ['Stay indoors if fallout plume is suspected.'],
      ORANGE: ['Seal ventilation and decontaminate exposed clothing.'],
      RED: ['Strict indoor concrete shielding; await official evacuation corridor.']
    }
  }
];

export function getPlaybookById(id) {
  return DISASTER_PLAYBOOKS.find((p) => p.id === id) || null;
}
