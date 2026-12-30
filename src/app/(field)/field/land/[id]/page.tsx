'use client';
import { useParams } from 'next/navigation';
import LandScreen from '@/components/field/LandScreen';

/** The address from before. Links use /field/land?id=…, which opens without internet too. */
export default function OldLandPage() { return <LandScreen id={useParams<{ id: string }>().id} />; }
