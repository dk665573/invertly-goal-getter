

#import "CDVInvokedUrlCommand.h"

@class CDVPlugin;
@class CDVPluginResult;

typedef NSURL* (^ UrlTransformerBlock)(NSURL*);

@protocol CDVCommandDelegate <NSObject>

@property (nonatomic, readonly) NSDictionary* settings;
@property (nonatomic, copy) UrlTransformerBlock urlTransformer;

- (NSString*)pathForResource:(NSString*)resourcepath;
- (id)getCommandInstance:(NSString*)pluginName;


- (void)sendPluginResult:(CDVPluginResult*)result callbackId:(NSString*)callbackId;

- (void)evalJs:(NSString*)js;




- (void)evalJs:(NSString*)js scheduledOnRunLoop:(BOOL)scheduledOnRunLoop;

- (void)evalJsHelper2:(NSString*)js;

- (void)runInBackground:(void (^)(void))block;

@end
