/**
 * Offline First-Aid Engine
 * Step-by-step guides for 10 critical emergencies.
 * Every guide prominently includes the "Stop and get a professional" rule.
 */

export const FIRST_AID_STOP_RULE =
  'STOP AND GET A PROFESSIONAL: Call 112 / 108 immediately. First aid bridges time until trained medical help arrives—never attempt invasive procedures beyond your training.';

export const FIRST_AID_GUIDES = [
  {
    id: 'cpr',
    title: 'CPR (Unresponsive & Not Breathing)',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'Check scene safety, tap shoulders, and shout "Are you okay?".',
      'Call 112 / 108 on speakerphone and ask someone to fetch an AED.',
      'Check breathing for no more than 10 seconds (gasping is not normal breathing).',
      'Place heel of one hand on center of chest, other hand on top, interlock fingers.',
      'Push hard and fast: 5–6 cm deep at 100–120 compressions/min (to the beat of "Stayin’ Alive"); allow full chest recoil.',
      'Continue uninterrupted until AED arrives, professional responders take over, or the person breathes normally.'
    ]
  },
  {
    id: 'severe-bleeding',
    title: 'Severe Bleeding',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'Protect yourself with gloves or clean plastic barrier if available.',
      'Apply firm, direct pressure directly onto the wound using clean gauze or cloth.',
      'Do NOT remove soaked dressings—stack fresh dressings on top and keep pressing.',
      'If life-threatening limb bleeding does not stop with direct pressure, apply a commercial tourniquet 5–7 cm above the wound (not over a joint) and note the exact time.',
      'Keep the person lying flat and warm to prevent shock while awaiting 112/108.'
    ]
  },
  {
    id: 'fractures',
    title: 'Fractures & Suspected Spine Injury',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'Do NOT move the person if neck/back injury is suspected unless there is immediate fire/flood danger.',
      'Immobilize the injured limb in the position found using padded splints (wood/cardboard) above and below the break.',
      'Never try to push a protruding bone back in or straighten an angulated joint.',
      'Apply a wrapped cold pack to reduce swelling and monitor fingers/toes for warmth and color.'
    ]
  },
  {
    id: 'burns',
    title: 'Thermal & Chemical Burns',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'Stop the burning process; for chemical burns, brush off dry powder first then flush with running water for 20 minutes.',
      'Cool thermal burns under cool (not ice-cold) running water for 20 minutes.',
      'Remove rings, watches, and non-sticking clothing before swelling starts.',
      'Cover loosely with clean non-fluffy cling film or sterile gauze.',
      'NEVER apply butter, toothpaste, oil, ice, or break blisters.'
    ]
  },
  {
    id: 'drowning',
    title: 'Drowning / Near-Drowning',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'Reach or throw a flotation device—do NOT enter swift floodwater unless trained and tethered.',
      'Once on safe ground, check responsiveness and breathing; call 112 / 108.',
      'If not breathing, start CPR immediately (give 2 rescue breaths followed by 30 compressions if trained; otherwise continuous chest compressions).',
      'Do NOT try to press water out of the stomach—this causes vomiting and aspiration.',
      'Even if the person recovers, hospital evaluation is mandatory for secondary lung injury.'
    ]
  },
  {
    id: 'electrocution',
    title: 'Electrocution / Electric Shock',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'DO NOT touch the victim while they are still in contact with a live source or standing in energized water.',
      'Turn off the main power/breaker ONLY if safe and dry; otherwise wait for utility/fire teams for high-voltage lines.',
      'Once power is confirmed off, check breathing and start CPR if unresponsive.',
      'Cover entry/exit electrical burns with dry sterile dressings and seek emergency hospital care.'
    ]
  },
  {
    id: 'snakebite',
    title: 'Snakebite',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'Move the person calmly away from the snake; keep the bitten limb immobilized at or slightly below heart level.',
      'Remove rings, bangles, or tight shoes before swelling occurs.',
      'Transport immediately to the nearest hospital with Anti-Snake Venom (ASV)—call 108/112.',
      'NEVER cut the wound, suck out venom, apply ice, tourniquets, or herbal pastes.'
    ]
  },
  {
    id: 'heatstroke',
    title: 'Heatstroke (Medical Emergency)',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'Recognize red flags: high body temperature, confusion, slurred speech, seizures, or hot/dry or heavily sweating skin.',
      'Call 112 / 108 immediately and move the person to shade/air-conditioning.',
      'Cool aggressively: soak clothing with cool water, fan continuously, and place ice/wet packs on neck, armpits, and groin.',
      'Do NOT force fluids if the person is confused, vomiting, or unconscious.'
    ]
  },
  {
    id: 'hypothermia',
    title: 'Hypothermia',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'Move the person gently out of wind/rain into a dry shelter; handle gently to avoid heart rhythm issues.',
      'Remove wet clothes and wrap in dry blankets/layers, covering the head.',
      'Warm the core (chest, neck, groin) gradually; offer warm sweet drinks ONLY if fully alert.',
      'NEVER place in hot water or rub limbs vigorously.'
    ]
  },
  {
    id: 'crush-injury',
    title: 'Crush Injury (Debris / Collapse)',
    stopAndGetProfessional: FIRST_AID_STOP_RULE,
    steps: [
      'If a limb has been pinned under heavy debris for >15 minutes, DO NOT lift the object without medical/NDRF oversight if avoidable—sudden release can trigger fatal crush syndrome.',
      'Call 112 / NDRF immediately and report the exact duration of entrapment.',
      'Keep the person warm, hydrated (if alert and uninjured abdomen), and monitor breathing while waiting for rescue.'
    ]
  }
];
