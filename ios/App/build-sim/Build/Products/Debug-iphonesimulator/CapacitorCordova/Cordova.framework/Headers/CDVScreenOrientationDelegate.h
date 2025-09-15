

#import <Foundation/Foundation.h>

@protocol CDVScreenOrientationDelegate <NSObject>

#if __IPHONE_OS_VERSION_MAX_ALLOWED < 90000  
- (NSUInteger)supportedInterfaceOrientations;  
#else  
- (UIInterfaceOrientationMask)supportedInterfaceOrientations;
#endif

- (BOOL)shouldAutorotateToInterfaceOrientation:(UIInterfaceOrientation)interfaceOrientation;
- (BOOL)shouldAutorotate;

@end
