import 'package:flutter/material.dart';
import 'package:flutter_chat_ui/flutter_chat_ui.dart';
import 'package:flutter_chat_types/flutter_chat_types.dart' as types;
import 'package:get/get.dart';
import 'package:iconsax/iconsax.dart';
import 'package:t_utils/common/widgets/containers/t_container.dart';
import 'package:t_utils/utils/constants/sizes.dart';
import 'package:t_utils/utils/device/device_utility.dart';
import '../../../../../utils/constants/enums.dart';
import '../../../../../utils/constants/sizes.dart';
import '../../../../personalization/controllers/user_controller.dart';
import '../../../controllers/chat_controller.dart';
import '../../../models/chat_model.dart';
import 'package:flutter_chat_ui/flutter_chat_ui.dart' show Chat, ChatController;

class MessagesScreen extends StatelessWidget {
  MessagesScreen({super.key});
  final ChatController chatController = Get.put(ChatController());
  final TextEditingController _textController = TextEditingController();
  @override
  Widget build(BuildContext context) {
    chatController.currentChat.value = Get.arguments ?? ChatModel.empty();
    chatController.currentChatId.value = Get.parameters['id'] ?? '';
    final sender = UserController.instance.user.value;
    chatController.fetchMessages();
    return Column(
      children: [
        SizedBox(height: TSizes().spaceBtwSections),
        Container(),
        TContainer(
          height: TDeviceUtils.getScreenHeight(context) * 0.7 + (TDeviceUtils.isDesktopScreen(context) ? 70 : 130),
          child: Obx(() {
            if (chatController.isLoading.value) {
              return const Center(child: CircularProgressIndicator());
            } else {
              // Map messages to the format required by flutter_chat_ui
              List<types.Message> messages = chatController.messages.map((message) {
                // Check the message type and map it to the appropriate flutter_chat_ui message type
                switch (message.type) {
                  case MessageType.text:
                    return types.TextMessage(
                      id: message.id,
                      showStatus: true,
                      text: message.content,
                      type: types.MessageType.text,
                      author: types.User(id: message.senderId),
                      createdAt: message.timestamp.millisecondsSinceEpoch,
                      status: mapMessageStatus(message.status),
                    );
                  case MessageType.image:
                    return types.ImageMessage(
                      id: message.id,
                      showStatus: true,
                      uri: message.content,
                      name: 'Image',
                      size: 10,
                      type: types.MessageType.image,
                      author: types.User(id: message.senderId),
                      createdAt: message.timestamp.millisecondsSinceEpoch,
                      status: mapMessageStatus(message.status),
                    );
                  case MessageType.audio:
                    throw UnimplementedError();
                }
              }).toList();

              return Stack(
                children: [
                  Positioned.fill(
                    child: Chat(
                      messages: messages,
                      onSendPressed: (partialText) {},
                      user: types.User(
                          id: sender.id, imageUrl: sender.profilePicture, role: types.Role.user, firstName: sender.firstName, lastName: sender.lastName),
                      showUserNames: true,
                      showUserAvatars: true,
                      usePreviewData: true,
                      customBottomWidget: _buildCustomInputToolbar(context),
                      //textMessageOptions: const TextMessageOptions(isTextSelectable: true),
                     // textMessageOptions: const TextMessageOptions(),
                    ),
                  ),
                ],
              );
            }
          }),
        ),
      ],
    );
  }
  Widget _buildCustomInputToolbar(context) {
    return TContainer(
      margin: EdgeInsets.all(TSizes().defaultSpace / 2),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      backgroundColor: const Color(0xff1d1c21),
      child: Column(
        children: [
          Row(
            children: [
              if (chatController.isSendingAttachment.value)
                const CircularProgressIndicator(color: Colors.white, strokeWidth: 1)
              else
                IconButton(
                  icon: const Icon(Iconsax.attach_circle, color: Colors.grey),
                  onPressed: () {}, // Handle attachment logic
                ),
              Expanded(
                child: TextFormField(
                  controller: _textController,
                  // Text editing controller
                  style: Theme.of(context).textTheme.bodyLarge!.apply(color: Colors.white),
                  decoration: InputDecoration(
                    hintText: 'Type a message...',
                    fillColor: const Color(0xff1d1c21),
                    border: InputBorder.none,
                    hintStyle: TextStyle(color: Colors.grey[500]),
                    errorBorder: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    disabledBorder: InputBorder.none,
                    focusedErrorBorder: InputBorder.none,
                  ),
                  onChanged: (value) => value.isEmpty ? chatController.isEditing.value = false : chatController.isEditing.value = true,
                  onFieldSubmitted: (value) {
                    chatController.sendTextMessage(value);
                    _textController.clear();
                  },
                ),
              ),
              if (chatController.isEditing.value)
                IconButton(
                  icon: const Icon(Iconsax.send_1, color: Colors.blue),
                  onPressed: () {
                    if (_textController.text.isNotEmpty) {
                      chatController.sendTextMessage(_textController.text);
                      _textController.clear();
                    }
                  },
                ),
            ],
          ),
        ],
      ),
    );
  }
  types.Status mapMessageStatus(ChatMessageStatus messageStatus) {
    switch (messageStatus) {
      case ChatMessageStatus.failed:
        return types.Status.error;
      case ChatMessageStatus.read:
        return types.Status.seen;
      case ChatMessageStatus.delivered:
        return types.Status.delivered;
      case ChatMessageStatus.sent:
        return types.Status.sent;
      case ChatMessageStatus.sending:
        return types.Status.sending;
    }
  }
}