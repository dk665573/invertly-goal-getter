import { Purchases, PurchasesOffering, CustomerInfo } from '@revenuecat/purchases-capacitor';
import { isNativePlatform } from './platformDetection';

export interface RevenueCatProduct {
  identifier: string;
  title: string;
  price: number;
  priceString: string;
  duration: string;
}

class RevenueCatService {
  private isInitialized = false;

  async initialize() {
    if (!isNativePlatform() || this.isInitialized) {
      return;
    }

    try {
      // Initialize RevenueCat with your API keys
      // You'll need to set these in your RevenueCat dashboard
      await Purchases.configure({
        apiKey: "YOUR_REVENUECAT_API_KEY_HERE", // This would come from env/config
      });
      
      this.isInitialized = true;
      console.log('RevenueCat initialized successfully');
    } catch (error) {
      console.error('Failed to initialize RevenueCat:', error);
      throw error;
    }
  }

  async getOfferings(): Promise<RevenueCatProduct[]> {
    if (!isNativePlatform()) {
      throw new Error('RevenueCat is only available on native platforms');
    }

    try {
      const offerings = await Purchases.getOfferings();
      const currentOffering = offerings.current;
      
      if (!currentOffering) {
        return [];
      }

      const products: RevenueCatProduct[] = [];
      
      // Convert RevenueCat packages to our format
      Object.values(currentOffering.availablePackages).forEach((pkg: any) => {
        products.push({
          identifier: pkg.identifier,
          title: pkg.storeProduct.title,
          price: pkg.storeProduct.price,
          priceString: pkg.storeProduct.priceString,
          duration: this.mapDurationFromIdentifier(pkg.identifier),
        });
      });

      return products;
    } catch (error) {
      console.error('Failed to get RevenueCat offerings:', error);
      throw error;
    }
  }

  async purchaseProduct(productIdentifier: string): Promise<CustomerInfo> {
    if (!isNativePlatform()) {
      throw new Error('RevenueCat purchases are only available on native platforms');
    }

    try {
      const offerings = await Purchases.getOfferings();
      const currentOffering = offerings.current;
      
      if (!currentOffering) {
        throw new Error('No offerings available');
      }

      const packageToPurchase = Object.values(currentOffering.availablePackages)
        .find((pkg: any) => pkg.identifier === productIdentifier);

      if (!packageToPurchase) {
        throw new Error(`Package with identifier ${productIdentifier} not found`);
      }

      const { customerInfo } = await Purchases.purchasePackage({ aPackage: packageToPurchase as any });
      return customerInfo;
    } catch (error) {
      console.error('Failed to purchase product:', error);
      throw error;
    }
  }

  async getCustomerInfo(): Promise<CustomerInfo> {
    if (!isNativePlatform()) {
      throw new Error('RevenueCat is only available on native platforms');
    }

    try {
      const { customerInfo } = await Purchases.getCustomerInfo();
      return customerInfo;
    } catch (error) {
      console.error('Failed to get customer info:', error);
      throw error;
    }
  }

  async restorePurchases(): Promise<CustomerInfo> {
    if (!isNativePlatform()) {
      throw new Error('RevenueCat is only available on native platforms');
    }

    try {
      const { customerInfo } = await Purchases.restorePurchases();
      return customerInfo;
    } catch (error) {
      console.error('Failed to restore purchases:', error);
      throw error;
    }
  }

  private mapDurationFromIdentifier(identifier: string): string {
    if (identifier.toLowerCase().includes('monthly') || identifier.toLowerCase().includes('month')) {
      return 'month';
    }
    if (identifier.toLowerCase().includes('annual') || identifier.toLowerCase().includes('year')) {
      return 'year';
    }
    return 'month'; // Default fallback
  }

  isSubscriptionActive(customerInfo: CustomerInfo): boolean {
    return Object.keys(customerInfo.entitlements.active).length > 0;
  }
}

export const revenueCatService = new RevenueCatService();