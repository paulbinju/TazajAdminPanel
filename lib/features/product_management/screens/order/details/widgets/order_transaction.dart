import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:iconsax/iconsax.dart';

import 'package:t_utils/t_utils.dart';

import '../../../../controllers/order/order_detail_controller.dart';

class OrderTransaction extends StatelessWidget {
  const OrderTransaction({
    super.key,
  });

  @override
  Widget build(BuildContext context) {
    final controller = OrderDetailController.instance;
    return TContainer(
      padding: EdgeInsets.all(TSizes().defaultSpace),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const TTextWithIcon(text: 'Order Transactions', icon: Iconsax.transaction_minus),
          SizedBox(height: TSizes().spaceBtwSections),

          // Adjust as per your needs
          Row(
            children: [
              Expanded(
                flex: 2,
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Payment via Cash on Delivery', style: Theme.of(context).textTheme.titleLarge),
                          // Adjust your Payment Method Fee if any
                          Text('Cash on Delivery fee \$0', style: Theme.of(context).textTheme.labelMedium),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Date', style: Theme.of(context).textTheme.labelMedium),
                    Obx(() => Text(controller.order.value.formattedDate, style: Theme.of(context).textTheme.bodyLarge)),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Total', style: Theme.of(context).textTheme.labelMedium),
                    Obx(() => Text('\$${controller.order.value.calculateGrandTotal().toStringAsFixed(1)}', style: Theme.of(context).textTheme.bodyLarge)),
                  ],
                ),
              ),
            ],
          )
        ],
      ),
    );
  }
}
