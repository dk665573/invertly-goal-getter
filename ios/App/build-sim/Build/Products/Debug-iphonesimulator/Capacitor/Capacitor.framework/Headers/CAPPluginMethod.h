#import "CAPPluginCall.h"
#import "CAPPlugin.h"

typedef enum {
  CAPPluginMethodArgumentNotNullable,
  CAPPluginMethodArgumentNullable
} CAPPluginMethodArgumentNullability;

typedef NSString CAPPluginReturnType;


@interface CAPPluginMethodArgument : NSObject

@property (nonatomic, copy) NSString *name;
@property (nonatomic, assign) CAPPluginMethodArgumentNullability nullability;

- (instancetype)initWithName:(NSString *)name nullability:(CAPPluginMethodArgumentNullability)nullability type:(NSString *)type;

@end


@interface CAPPluginMethod : NSObject

@property (nonatomic, assign) SEL selector;
@property (nonatomic, strong) NSString *name; 
@property (nonatomic, strong) CAPPluginReturnType *returnType; 

- (instancetype)initWithName:(NSString *)name returnType:(CAPPluginReturnType *)returnType;
- (instancetype)initWithSelector:(SEL)selector returnType:(CAPPluginReturnType *)returnType;

@end
