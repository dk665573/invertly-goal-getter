import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from 'lucide-react';

const StripeDebugger = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [debugData, setDebugData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const testStripeConnection = async () => {
    setIsLoading(true);
    setError(null);
    setDebugData(null);

    try {
      console.log('Testing Stripe connection...');
      const { data, error } = await supabase.functions.invoke('debug-stripe');
      
      if (error) {
        setError(error.message);
        console.error('Debug error:', error);
      } else {
        setDebugData(data);
        console.log('Debug data:', data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Debug error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>Stripe Connection Debugger</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button 
          onClick={testStripeConnection} 
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Testing Connection...
            </>
          ) : (
            'Test Stripe Connection'
          )}
        </Button>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md">
            <h3 className="font-semibold text-red-800">Error</h3>
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {debugData && (
          <div className="space-y-4">
            <div className="p-4 bg-green-50 border border-green-200 rounded-md">
              <h3 className="font-semibold text-green-800">Connection Status</h3>
              <p className="text-green-700">✅ Stripe API accessible</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-md">
                <h3 className="font-semibold text-blue-800">Products ({debugData.products_count})</h3>
                <div className="mt-2 space-y-2">
                  {debugData.products?.map((product: any) => (
                    <div key={product.id} className="text-sm">
                      <div className="font-medium">{product.name}</div>
                      <div className="text-gray-600">ID: {product.id}</div>
                      <div className="text-gray-600">Active: {product.active ? '✅' : '❌'}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-purple-50 border border-purple-200 rounded-md">
                <h3 className="font-semibold text-purple-800">Prices ({debugData.prices_count})</h3>
                <div className="mt-2 space-y-2">
                  {debugData.prices?.map((price: any) => (
                    <div key={price.id} className="text-sm">
                      <div className="font-medium">
                        ${(price.unit_amount / 100).toFixed(2)}/{price.interval || 'one-time'}
                      </div>
                      <div className="text-gray-600">ID: {price.id}</div>
                      <div className="text-gray-600">Active: {price.active ? '✅' : '❌'}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 bg-gray-50 border border-gray-200 rounded-md">
              <h3 className="font-semibold text-gray-800">Raw Data</h3>
              <pre className="mt-2 text-xs overflow-auto">
                {JSON.stringify(debugData, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default StripeDebugger;