export interface LicensePayload{licenseId:string;product:string;customerId:string;issuedAt:string;expiresAt:string|null;deviceIds:string[];features:string[]}
export function createLicensePayload(value:unknown):LicensePayload;
export function signLicense(payload:unknown,privateKey:import('node:crypto').KeyLike):string;
export function verifyLicense(token:string,publicKey:import('node:crypto').KeyLike,options?:{now?:number;product?:string;deviceId?:string}):{valid:boolean;reason:string;payload:LicensePayload|null};
export function isFeatureEnabled(payload:LicensePayload|null,feature:string):boolean;
