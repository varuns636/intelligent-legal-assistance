import type { Lawyer } from '../types'

// SAMPLE DATA for Module 3 (Lawyer Recommendation).
// These lawyers are FICTIONAL. The success scores are made-up sample values.

export const SAMPLE_LAWYERS: Lawyer[] = [
  { id: 'law-1', name: 'Adv. Meera Raghunath', specializations: ['Property', 'Civil'], city: 'Bengaluru', area: 'Whitefield', state: 'Karnataka', experienceYears: 14, successScore: 82 },
  { id: 'law-2', name: 'Adv. Arjun Shetty', specializations: ['Criminal', 'Cyber crime'], city: 'Bengaluru', area: 'Jayanagar', state: 'Karnataka', experienceYears: 9, successScore: 76 },
  { id: 'law-3', name: 'Adv. Farah Siddiqui', specializations: ['Cyber crime', 'Criminal'], city: 'Bengaluru', area: 'Koramangala', state: 'Karnataka', experienceYears: 7, successScore: 81 },
  { id: 'law-4', name: 'Adv. Kiran Hegde', specializations: ['Criminal'], city: 'Mysuru', area: 'Saraswathipuram', state: 'Karnataka', experienceYears: 22, successScore: 88 },
  { id: 'law-5', name: 'Adv. Rohan Deshpande', specializations: ['Consumer', 'Civil'], city: 'Pune', area: 'Shivajinagar', state: 'Maharashtra', experienceYears: 11, successScore: 74 },
  { id: 'law-6', name: 'Adv. Lakshmi Narayanan', specializations: ['Family', 'Civil'], city: 'Chennai', area: 'T. Nagar', state: 'Tamil Nadu', experienceYears: 18, successScore: 79 },
  { id: 'law-7', name: 'Adv. Priya Menon', specializations: ['Civil', 'Property', 'Consumer'], city: 'Bengaluru', area: 'HSR Layout', state: 'Karnataka', experienceYears: 6, successScore: 70 },
]

// Options for the "Case category" dropdown.
export const CASE_CATEGORIES = ['Criminal', 'Cyber crime', 'Civil', 'Property', 'Consumer', 'Family']

// Options for the "Preferred city" dropdown, with the state each city is in.
export const CITIES = [
  { city: 'Bengaluru', state: 'Karnataka' },
  { city: 'Mysuru', state: 'Karnataka' },
  { city: 'Pune', state: 'Maharashtra' },
  { city: 'Chennai', state: 'Tamil Nadu' },
]
