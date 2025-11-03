import { Request } from "express";

export function getClientIp(request: Request): string {
    const forwardedFor = request.headers['x-forwarded-for'];
    const realIp = request.headers['x-real-ip'];
    const clientIp = request.socket?.remoteAddress;

    if (forwardedFor) {
        return Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor.split(',')[0];
    }
    if (realIp) {
        return Array.isArray(realIp) ? realIp[0] : realIp;
    }
    return clientIp || 'unknown';
}