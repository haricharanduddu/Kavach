/**
 * Human Situations, Vulnerable Triage, Psychological First Aid,
 * Rumor Control, Post-Flood Disease Alerts & Recovery Tools.
 */

export const SITUATIONAL_MODES = [
  {
    id: 'shelter_in_place',
    title: 'Sheltering in Place (1st Floor / Interior)',
    actions: [
      'Move family, IDs, medicines, and dry rations to the 1st floor or interior windowless room.',
      'Turn off gas/electricity ONLY if dry and safe; keep a whistle and flashlight within reach.'
    ]
  },
  {
    id: 'evacuating',
    title: 'Evacuating Now',
    actions: [
      'Follow mapped high-ground safe corridors; never drive into flooded underpasses.',
      'Lock doors, take waterproof go-bag, and check in at the nearest verified shelter.'
    ]
  },
  {
    id: 'trapped_sos',
    title: 'Trapped / SOS',
    actions: [
      'Call 112 first; if no signal, trigger Offline SOS Queue + SMS link + whistle/Morse SOS.',
      'Conserve phone battery (Ultra-Dark Battery Saver); tap on pipes/walls if under debris.'
    ]
  },
  {
    id: 'vehicle_flood',
    title: 'Stuck in a Vehicle During a Flood',
    actions: [
      'If water rises around the tires or stalls the engine, ABANDON the vehicle immediately and move to high ground.',
      'If trapped inside with rising water: unbuckle, open window (or break side window at corner—never windshield), exit onto roof.'
    ]
  },
  {
    id: 'high_rise',
    title: 'In a High-Rise Building',
    actions: [
      'Never use elevators during fire, earthquake, or power-grid instability.',
      'During flood, stay above floodline; during fire, feel doors before opening and use pressurized/smoke-free stairs.'
    ]
  },
  {
    id: 'work_school_hospital',
    title: 'At Work / School / Hospital',
    actions: [
      'Follow institutional fire/evacuation wardens; account for children, patients, and visitors.',
      'Hospital staff: prioritize oxygen/ventilator backup power and horizontal/vertical patient triage.'
    ]
  },
  {
    id: 'on_boat',
    title: 'On a Boat / Ferry',
    actions: [
      'Put on life jackets immediately; keep weight low and centered.',
      'Stay clear of submerged power lines, bridge piers, and fast spillways.'
    ]
  }
];

export const VULNERABLE_PROTOCOLS = [
  {
    id: 'tourists_migrants',
    title: 'Tourists & Migrant Workers (Language Barrier)',
    guidance: [
      'Switch UI to English / Hindi / Telugu / Urdu or Icon-Only Mode immediately.',
      'Provide landmark-based directions to nearest verified shelter and 112 operator.'
    ]
  },
  {
    id: 'no_phone_proxy',
    title: 'People Without Phones (Proxy Reporting)',
    guidance: [
      'Volunteers and neighbors can submit a Proxy Report on behalf of someone without a device.',
      'Record landmark, headcount, medical need, and consent status without exposing private details publicly.'
    ]
  },
  {
    id: 'homeless',
    title: 'Unhoused / Homeless Populations',
    guidance: [
      'Direct or escort to GHMC/municipal night shelters and community halls with zero ID barrier during Red/Orange alerts.',
      'Prioritize dry blankets, clean water, and heat/cold protection.'
    ]
  },
  {
    id: 'separated_children',
    title: 'Separated Children / Lost-Child Protocol',
    guidance: [
      'Keep the child in a safe, well-lit public shelter desk with at least two verified volunteers present.',
      'Log sighting with DPDP consent/privacy masking—never post a child’s full photo or home address publicly; alert 1098 (Childline) and 112.'
    ]
  },
  {
    id: 'shelter_safety',
    title: 'Shelter Safety (Women & Children Protection)',
    guidance: [
      'Ensure separate, well-lit sleeping/sanitation areas, female volunteer presence, and 181 Women Helpline visibility.',
      'Maintain entry/exit logs and report any harassment immediately to shelter coordinator or 112.'
    ]
  }
];

export const PSYCHOLOGICAL_FIRST_AID = {
  title: 'Psychological First Aid & Panic Management',
  breathingExercise: 'Box Breathing (4-4-4-4): Inhale 4s -> Hold 4s -> Exhale 4s -> Hold 4s. Repeat 4 cycles.',
  grounding54321: '5 things you see, 4 you can touch, 3 you hear, 2 you smell, 1 you taste.',
  principles: [
    'LOOK: Check for safety, obvious urgent basic needs, and severe distress.',
    'LISTEN: Approach calmly, let people speak without forcing them to recount trauma.',
    'LINK: Connect them to factual updates, family tracing, food/water, and medical care.'
  ]
};

export const RUMOR_CONTROL = [
  {
    id: 'rumor-dam',
    claim: 'Unverified WhatsApp forward: "All city dams just burst—evacuate entire city!"',
    fact: 'Verify ONLY against CWC / IMD / NDMA SACHET feeds and 112/GHMC official bulletins. Do not forward unverified voice notes.',
    status: 'DEBUNKED_PATTERN'
  },
  {
    id: 'rumor-wetcloth',
    claim: 'Myth: "A wet handkerchief filters toxic chemical or wildfire smoke."',
    fact: 'False. Only certified N95/FFP2 masks filter fine smoke particulates; a wet cloth is a last resort for coarse dust only.',
    status: 'SAFETY_CORRECTION'
  }
];

export const POST_FLOOD_DISEASE_ALERTS = [
  {
    disease: 'Cholera & Acute Diarrheal Disease',
    prevention: 'Drink only boiled (1 min rolling boil) or chlorinated water; wash hands with soap; start ORS immediately if diarrhea begins.'
  },
  {
    disease: 'Dengue & Chikungunya',
    prevention: 'Empty stagnant water in tires, coolers, and containers within 48 hours of flood recession; use mosquito nets.'
  },
  {
    disease: 'Leptospirosis',
    prevention: 'Avoid wading barefoot in floodwater/mud; cover cuts with waterproof dressings; seek doctor immediately for fever + calf pain after flood exposure.'
  }
];

export const RECOVERY_TOOLS = {
  damageDocumentation: [
    'Photograph waterlines, structural cracks, damaged appliances, and Aadhaar/property papers with date/time visible before cleaning.',
    'Keep receipts for emergency repairs, temporary lodging, and medical bills.'
  ],
  insuranceAndCompensation: [
    'Notify insurer within 24–72 hours; request a surveyor before discarding damaged goods.',
    'Contact local Mandal/Tehsildar office for SDRF/State ex-gratia disaster relief forms.'
  ],
  debrisSafety: [
    'Wear heavy boots, thick gloves, and N95/FFP2 masks when clearing flood silt or ash.',
    'Watch for displaced snakes, broken glass, and energized fallen wires.'
  ],
  fairReliefDistribution: [
    'Log relief kits by household ID/token to prevent double-hoarding and ensure elderly, disabled, and female-headed households receive priority.'
  ]
};
