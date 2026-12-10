/**
 * Offline Location Disaster Dossiers
 * Sourced place data only (OpenStreetMap extracts & official Indian government directories).
 * Never allow an LLM to invent places, addresses, or phone numbers.
 */

export const REGIONAL_DOSSIERS = {
  hyderabad: {
    id: 'hyderabad',
    name: 'Hyderabad (Musi Basin & Urban Core)',
    state: 'Telangana',
    coordinates: { lat: 17.385, lon: 78.4867 },
    elevationMeters: 505,
    seismicZone: 'Zone II (Low-to-Moderate)',
    floodZone: 'High Urban Waterlogging & Musi Riverbank Flash Flood Risk',
    landslideZone: 'Low (Localized rocky outcrop/retaining wall risk in Banjara/Jubilee Hills)',
    terrainProfile:
      'Deccan Plateau granite terrain sloping toward the Musi River and interconnected cascading tanks (Hussain Sagar, Osman Sagar, Himayat Sagar). Impervious urban surfaces accelerate flash runoff during >60mm/hr cloudbursts.',
    historicalPatterns: [
      'October 2020 Flash Floods: 190–300mm rainfall in 24h caused severe inundation in Old City, LB Nagar, and Musi banks.',
      'Annual monsoon waterlogging hotspots: Begumpet, Nallakunta, Tolichowki, Malakpet, Amberpet.',
      'Pre-monsoon heatwaves routinely exceed 43°C in May.'
    ],
    places: [
      {
        id: 'hyd-hosp-1',
        type: 'hospital',
        name: 'Osmania General Hospital',
        address: 'Afzal Gunj, Hyderabad, Telangana 500012',
        phone: '040-24600146',
        lat: 17.3753,
        lon: 78.4744,
        elevationNote: 'Ground + Upper Wards',
        source: 'OpenStreetMap Extract & Telangana Health Directory',
        lastVerified: '2025-11-15'
      },
      {
        id: 'hyd-hosp-2',
        type: 'hospital',
        name: 'Gandhi Hospital',
        address: 'Musheerabad, Secunderabad, Telangana 500003',
        phone: '040-27505566',
        lat: 17.4241,
        lon: 78.5036,
        elevationNote: 'Elevated campus',
        source: 'OpenStreetMap Extract & Telangana Health Directory',
        lastVerified: '2025-11-15'
      },
      {
        id: 'hyd-hosp-3',
        type: 'hospital',
        name: 'NIMS (Nizam’s Institute of Medical Sciences)',
        address: 'Punjagutta, Hyderabad, Telangana 500082',
        phone: '040-23489000',
        lat: 17.4216,
        lon: 78.4526,
        elevationNote: 'High ground',
        source: 'OpenStreetMap Extract',
        lastVerified: '2025-11-15'
      },
      {
        id: 'hyd-shelter-1',
        type: 'shelter',
        name: 'GHMC Community Hall — Amberpet (High Ground)',
        address: 'Amberpet Main Rd, Hyderabad, Telangana 500013',
        phone: '040-21111111',
        lat: 17.3921,
        lon: 78.5162,
        elevationNote: 'First-floor safe hall above floodline',
        source: 'GHMC Disaster Management List',
        lastVerified: '2025-10-30'
      },
      {
        id: 'hyd-shelter-2',
        type: 'shelter',
        name: 'Yousufguda Indoor Stadium Relief Camp',
        address: 'Yousufguda, Hyderabad, Telangana 500045',
        phone: '040-21111111',
        lat: 17.4342,
        lon: 78.4316,
        elevationNote: 'High-ground ridge (~535m)',
        source: 'GHMC / Telangana SDMA',
        lastVerified: '2025-10-30'
      },
      {
        id: 'hyd-fire-1',
        type: 'fire_police',
        name: 'Gowliguda Fire Station & Control',
        address: 'Gowliguda, Hyderabad, Telangana 500012',
        phone: '101',
        lat: 17.3788,
        lon: 78.4812,
        elevationNote: 'Central dispatch',
        source: 'Telangana State Disaster Response & Fire Services',
        lastVerified: '2025-11-10'
      },
      {
        id: 'hyd-pharm-1',
        type: 'pharmacy',
        name: 'Apollo Pharmacy — Punjagutta 24x7',
        address: 'Punjagutta Cross Roads, Hyderabad 500082',
        phone: '040-23412341',
        lat: 17.4245,
        lon: 78.4511,
        elevationNote: 'Accessible via NH65',
        source: 'OpenStreetMap Extract',
        lastVerified: '2025-11-01'
      }
    ],
    helplines: [
      { label: 'National Emergency (Police/Fire/Medical)', number: '112', source: 'Govt of India', lastVerified: '2025-12-01' },
      { label: 'GHMC Monsoon & Flood Control Room', number: '040-21111111', source: 'GHMC Official', lastVerified: '2025-11-20' },
      { label: 'HYDRAA Disaster Helpline', number: '040-29560505', source: 'Telangana Govt', lastVerified: '2025-11-20' },
      { label: 'Ambulance (EMRI 108)', number: '108', source: 'Govt of Telangana', lastVerified: '2025-12-01' },
      { label: 'Women & Child Helpline', number: '181', source: 'Govt of India', lastVerified: '2025-12-01' }
    ],
    vectorMap: {
      viewBox: '0 0 800 500',
      waterways: [
        { name: 'Musi River', d: 'M 40 320 Q 260 350 430 330 T 760 310' },
        { name: 'Hussain Sagar', cx: 390, cy: 195, rx: 52, ry: 34 }
      ],
      hazardZones: [
        { id: 'hz-musi', label: 'Musi Floodplain (Red)', type: 'polygon', points: '120,305 680,290 680,365 120,375', level: 'RED' },
        { id: 'hz-nal', label: 'Nallakunta Waterlogging (Orange)', type: 'circle', cx: 520, cy: 255, r: 42, level: 'ORANGE' }
      ],
      safeCorridors: [
        { id: 'sc-nh65', label: 'NH65 High-Ground Corridor', points: '140,120 320,165 480,145 680,130' },
        { id: 'sc-inner', label: 'Secunderabad Ridge Link', points: '390,145 505,110 640,115' }
      ],
      markers: [
        { id: 'm-yousufguda', kind: 'shelter', label: 'Yousufguda Shelter (High Ground)', x: 210, y: 135 },
        { id: 'm-amberpet', kind: 'shelter', label: 'GHMC Amberpet Hall', x: 565, y: 235 },
        { id: 'm-gandhi', kind: 'hospital', label: 'Gandhi Hospital', x: 485, y: 125 },
        { id: 'm-osmania', kind: 'hospital', label: 'Osmania Hospital', x: 365, y: 315 },
        { id: 'm-nims', kind: 'hospital', label: 'NIMS Punjagutta', x: 295, y: 185 }
      ],
      demoVehicles: [
        { id: 'veh-hyd-1', label: 'Demo Rescue Boat RB-01', x: 430, y: 325, isSimulation: true },
        { id: 'veh-hyd-2', label: 'Demo Relief Van RV-04', x: 315, y: 165, isSimulation: true }
      ]
    }
  },

  visakhapatnam: {
    id: 'visakhapatnam',
    name: 'Visakhapatnam (Coastal Cyclone & Industrial Belt)',
    state: 'Andhra Pradesh',
    coordinates: { lat: 17.6868, lon: 83.2185 },
    elevationMeters: 45,
    seismicZone: 'Zone II',
    floodZone: 'High Storm Surge & Coastal Cyclone Wind Risk',
    landslideZone: 'Moderate-to-High (Kailasagiri & Simhachalam hill slopes during heavy rain)',
    terrainProfile:
      'East Coast bayfront bordered by Eastern Ghats hill spurs (Kailasagiri, Yarada). Low-lying coastal wards face storm surge and tsunami exposure; industrial corridor requires chemical-plume preparedness.',
    historicalPatterns: [
      'Cyclone Hudhud (2014): 185 km/h gusts, severe power/telecom outage for 4–7 days.',
      'May 2020 LG Polymers styrene gas leak: highlighted crosswind/upwind evacuation vs shelter-in-place.'
    ],
    places: [
      {
        id: 'vskp-hosp-1',
        type: 'hospital',
        name: 'King George Hospital (KGH)',
        address: 'Maharani Peta, Visakhapatnam, AP 530002',
        phone: '0891-2564891',
        lat: 17.7072,
        lon: 83.3065,
        elevationNote: 'Main referral hospital',
        source: 'OpenStreetMap Extract & AP Health Dept',
        lastVerified: '2025-11-12'
      },
      {
        id: 'vskp-shelter-1',
        type: 'shelter',
        name: 'MVP Colony Multipurpose Cyclone Shelter',
        address: 'Sector 4, MVP Colony, Visakhapatnam 530017',
        phone: '0891-2746300',
        lat: 17.7412,
        lon: 83.3345,
        elevationNote: 'Inland elevated (>25m MSL)',
        source: 'APSDMA Cyclone Shelter Directory',
        lastVerified: '2025-10-25'
      }
    ],
    helplines: [
      { label: 'National Emergency', number: '112', source: 'Govt of India', lastVerified: '2025-12-01' },
      { label: 'GVMC Cyclone Control Room', number: '1800-425-00009', source: 'GVMC Official', lastVerified: '2025-11-18' },
      { label: 'APSDMA State Control', number: '1070', source: 'APSDMA', lastVerified: '2025-12-01' }
    ],
    vectorMap: {
      viewBox: '0 0 800 500',
      waterways: [{ name: 'Bay of Bengal Coastline', d: 'M 620 20 Q 590 220 560 480' }],
      hazardZones: [
        { id: 'hz-surge', label: 'Coastal Storm Surge Zone (Red)', type: 'polygon', points: '540,30 620,20 580,480 500,480', level: 'RED' },
        { id: 'hz-hill', label: 'Kailasagiri Slope Slip Risk (Yellow)', type: 'circle', cx: 430, cy: 110, r: 45, level: 'YELLOW' }
      ],
      safeCorridors: [
        { id: 'sc-nh16', label: 'NH16 Inland Evacuation Route', points: '520,280 360,240 160,210' }
      ],
      markers: [
        { id: 'm-mvp', kind: 'shelter', label: 'MVP Cyclone Shelter', x: 410, y: 210 },
        { id: 'm-kgh', kind: 'hospital', label: 'King George Hospital', x: 485, y: 310 }
      ],
      demoVehicles: [
        { id: 'veh-vskp-1', label: 'Demo NDRF Unit V-02', x: 360, y: 240, isSimulation: true }
      ]
    }
  },

  vijayawada: {
    id: 'vijayawada',
    name: 'Vijayawada (Krishna Riverine Floodplain)',
    state: 'Andhra Pradesh',
    coordinates: { lat: 16.5062, lon: 80.648 },
    elevationMeters: 23,
    seismicZone: 'Zone III (Moderate)',
    floodZone: 'High Riverine & Budameru Rivulet Flash Flood Risk',
    landslideZone: 'Moderate (Indrakeeladri & Mogalrajapuram hillocks)',
    terrainProfile:
      'Low-lying alluvial plain along the Krishna River downstream of Prakasam Barrage, intersected by the Budameru drain and irrigation canals.',
    historicalPatterns: [
      'September 2024 Budameru & Krishna Floods: >300mm rainfall + barrage discharge inundated Ajit Singh Nagar and low-lying wards.'
    ],
    places: [
      {
        id: 'vja-hosp-1',
        type: 'hospital',
        name: 'Government General Hospital (GGH) Vijayawada',
        address: 'Suryaraopet, Vijayawada, AP 520002',
        phone: '0866-2576007',
        lat: 16.5131,
        lon: 80.6414,
        elevationNote: 'Central city',
        source: 'OpenStreetMap Extract & AP Health Dept',
        lastVerified: '2025-11-14'
      },
      {
        id: 'vja-shelter-1',
        type: 'shelter',
        name: 'Indira Gandhi Municipal Stadium Relief Center',
        address: 'MG Road, Vijayawada, AP 520010',
        phone: '0866-2422400',
        lat: 16.5048,
        lon: 80.6352,
        elevationNote: 'Upper concourse safe zone',
        source: 'VMC / APSDMA',
        lastVerified: '2025-11-05'
      }
    ],
    helplines: [
      { label: 'National Emergency', number: '112', source: 'Govt of India', lastVerified: '2025-12-01' },
      { label: 'VMC Flood Control', number: '0866-2424172', source: 'VMC Official', lastVerified: '2025-11-15' },
      { label: 'APSDMA State Control', number: '1070', source: 'APSDMA', lastVerified: '2025-12-01' }
    ],
    vectorMap: {
      viewBox: '0 0 800 500',
      waterways: [
        { name: 'Krishna River', d: 'M 40 380 Q 320 360 760 400' },
        { name: 'Budameru Drain', d: 'M 80 120 Q 380 150 720 110' }
      ],
      hazardZones: [
        { id: 'hz-budameru', label: 'Budameru Flood Zone (Red)', type: 'polygon', points: '120,90 650,80 650,180 120,175', level: 'RED' }
      ],
      safeCorridors: [
        { id: 'sc-mg', label: 'MG Road Elevated Corridor', points: '180,290 420,275 680,270' }
      ],
      markers: [
        { id: 'm-igms', kind: 'shelter', label: 'IGMS Relief Center', x: 390, y: 275 },
        { id: 'm-ggh', kind: 'hospital', label: 'GGH Vijayawada', x: 445, y: 240 }
      ],
      demoVehicles: [
        { id: 'veh-vja-1', label: 'Demo Boat Squad K-03', x: 340, y: 140, isSimulation: true }
      ]
    }
  }
};

export function getDossier(regionId) {
  return REGIONAL_DOSSIERS[regionId] || REGIONAL_DOSSIERS.hyderabad;
}

export function listDossierSummaries() {
  return Object.values(REGIONAL_DOSSIERS).map((d) => ({
    id: d.id,
    name: d.name,
    state: d.state,
    coordinates: d.coordinates,
    elevationMeters: d.elevationMeters,
    seismicZone: d.seismicZone,
    floodZone: d.floodZone
  }));
}
