export const isPublic = false;

import React, { useState, useEffect } from 'react';
import { Attraction } from '@/api/entities';
import { AttractionContract } from '@/api/entities';
import { Destination } from '@/api/entities';
import { AttractionPricing } from '@/api/entities';

import { useLanguage } from '../components/language/LanguageProvider';

// New component imports
import ContractUploadForm from '../components/pricing/ContractUploadForm';
import PricingManager from '../components/pricing/PricingManager';

export default function AttractionPricingAI() {
    const { t, isRTL } = useLanguage();
    const [key, setKey] = useState(0);
    const [destinations, setDestinations] = useState([]);

    useEffect(() => {
        const loadDestinations = async () => {
            try {
                const destinationsData = await Destination.list();
                setDestinations(destinationsData);
            } catch (error) {
                console.error("Error loading destinations:", error);
            }
        };
        loadDestinations();
    }, []);

    const refreshData = () => {
        setKey(prevKey => prevKey + 1);
    };

    return (
        <div className={`p-6 bg-white min-h-screen ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
             <div className="space-y-8">
                <div>
                    <ContractUploadForm
                        contractEntity={AttractionContract}
                        itemEntity={Attraction}
                        itemType="attraction"
                        onUploadSuccess={refreshData}
                        title={t('uploadNewContract')}
                        itemNameLabel={t('attraction')}
                        selectItemPlaceholder={t('selectExistingAttraction')}
                        addNewItemText={t('orAddNewAttraction')}
                        newItemNamePlaceholder={t('newAttractionName')}
                        destinations={destinations}
                    />
                </div>
                <div>
                    <PricingManager
                        key={key}
                        contractEntity={AttractionContract}
                        pricingEntity={AttractionPricing}
                        itemEntity={Attraction}
                        itemType="attraction"
                        title={t('uploadedContractsHistory')}
                    />
                </div>
            </div>
        </div>
    );
}