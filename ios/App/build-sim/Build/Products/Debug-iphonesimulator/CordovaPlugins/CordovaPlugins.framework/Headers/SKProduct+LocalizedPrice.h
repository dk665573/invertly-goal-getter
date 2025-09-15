#import <Foundation/Foundation.h>
#import <StoreKit/StoreKit.h>


#ifndef __has_feature
# define __has_feature(x) 0
#endif

#if __has_feature(objc_arc)
# define ARC_ENABLED 1
#else
# define ARC_DISABLED 1
#endif




@interface SKProduct (LocalizedPrice)

@property (nonatomic, readonly) NSString *localizedPrice;
@property (nonatomic, readonly) NSString *localizedIntroPrice;

@end
