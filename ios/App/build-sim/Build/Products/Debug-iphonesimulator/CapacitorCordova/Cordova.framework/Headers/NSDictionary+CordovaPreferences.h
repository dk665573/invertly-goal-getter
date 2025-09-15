

#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

@interface NSDictionary (CordovaPreferences)

- (id)cordovaSettingForKey:(NSString*)key;
- (BOOL)cordovaBoolSettingForKey:(NSString*)key defaultValue:(BOOL)defaultValue;
- (CGFloat)cordovaFloatSettingForKey:(NSString*)key defaultValue:(CGFloat)defaultValue;

@end

@interface NSMutableDictionary (CordovaPreferences)

- (void)setCordovaSetting:(id)value forKey:(NSString*)key;

@end
