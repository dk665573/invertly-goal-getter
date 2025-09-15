

#import <UIKit/UIKit.h>
#import "CDVPlugin.h"

@interface CDVPlugin (CDVPluginResources)


- (NSString*)pluginLocalizedString:(NSString*)key;


- (UIImage*)pluginImageResource:(NSString*)name;

@end
