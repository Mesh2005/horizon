'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import LandScreen from '@/components/field/LandScreen';
import { FieldSkeleton } from '@/components/field/FieldShell';

/** One page for every land, so the phone can keep it and open it without internet. */
function Page() { const id = useSearchParams().get('id') || ''; return <LandScreen key={id} id={id} />; }
export default function LandPage() { return <Suspense fallback={<FieldSkeleton />}><Page /></Suspense>; }
