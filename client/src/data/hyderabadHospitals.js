export const HYDERABAD_HOSPITALS = [
  { id: 'hyd-1', name: 'GSSH', area: 'Narayanguda', lat: 17.3969711, lng: 78.4884360 },
  { id: 'hyd-2', name: 'Animal Care Clinic', area: 'Banjara Hills', lat: 17.4212340, lng: 78.4406230 },
  { id: 'hyd-3', name: 'Canfel Pet Clinic', area: 'Punjagutta', lat: 17.4264109, lng: 78.4487997 },
  { id: 'hyd-4', name: 'Vet N Pet Hospital', area: 'Film Nagar', lat: 17.4141720, lng: 78.4052390 },
  { id: 'hyd-5', name: "Olive's Pet Clinic", area: 'Chikkadpally', lat: 17.4057375, lng: 78.4930924 },
  { id: 'hyd-6', name: 'Allvet Pet Clinic', area: 'Banjara Hills', lat: 17.4265901, lng: 78.4351032 },
  { id: 'hyd-7', name: 'Government Veterinary Hospital', area: 'Masab Tank', lat: 17.3981936, lng: 78.4543602 },
  { id: 'hyd-8', name: "Hannah's Pet Clinic", area: 'Madinaguda', lat: 17.4912770, lng: 78.3359710 },
  { id: 'hyd-9', name: 'Hope Animal Clinic', area: 'Langar Houz', lat: 17.3741810, lng: 78.4142390 },
  { id: 'hyd-10', name: 'Cornerstone Pet Clinic', area: 'Banjara Hills', lat: 17.4111045, lng: 78.4325811 },
  { id: 'hyd-11', name: 'Dr Dog Pet Hospital', area: 'Jubilee Hills', lat: 17.4147068, lng: 78.4214643 },
  { id: 'hyd-12', name: 'Claws and Paws', area: 'Banjara Hills', lat: 17.4152158, lng: 78.4387655 },
  { id: 'hyd-13', name: "Dr Pulpa's Pet Clinic", area: 'Kukatpally', lat: 17.4982237, lng: 78.3842418 },
  { id: 'hyd-14', name: 'Government Veterinary Hospital', area: 'Chandrayangutta', lat: 17.3313136, lng: 78.4804313 },
  { id: 'hyd-15', name: 'Primary Veterinary Centre', area: 'Hayathnagar', lat: 17.3272504, lng: 78.6051255 },
  { id: 'hyd-16', name: 'Bhavani Veterinary Clinic', area: 'Mansoorabad', lat: 17.3533083, lng: 78.5572853 },
  { id: 'hyd-17', name: 'K9 and Kat Pet Clinic', area: 'Madhapur', lat: 17.4464185, lng: 78.3890122 },
  { id: 'hyd-18', name: 'Animal Health India', area: 'Malakpet', lat: 17.3764097, lng: 78.4949188 },
  { id: 'hyd-19', name: 'Veterinary Public Health Association', area: 'Shantinagar', lat: 17.4011210, lng: 78.4556491 },
];

export function distanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
