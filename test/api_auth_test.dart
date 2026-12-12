import 'package:femora/services/api_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  tearDown(() => ApiService.tokenProvider = null);

  test('every request to the server carries the signed-in user\'s token', () async {
    final seen = <String?>[];
    ApiService.tokenProvider = () async => 'id-token-1';
    final api = ApiService(client: MockClient((r) async {
      seen.add(r.headers['Authorization']);
      return http.Response('{"reply":"hi","source":"gemini","urgency":"none","language":"en","sources":[]}', 200);
    }));
    await api.chat(messages: [{'role': 'user', 'content': 'hello'}]);
    expect(seen, ['Bearer id-token-1']);
    expect(ApiService.imageHeaders, {'Authorization': 'Bearer id-token-1'});
  });

  test('an expired sign-in is explained, not shown as a server error', () async {
    ApiService.tokenProvider = () async => 'old';
    final api = ApiService(client: MockClient((r) async => http.Response('{"detail":"Please sign in"}', 401)));
    expect(
        () => api.chat(messages: [{'role': 'user', 'content': 'hello'}]),
        throwsA(isA<ApiException>().having((e) => e.message, 'message', ApiService.signInAgain)));
  });
}
