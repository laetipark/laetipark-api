import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';

interface ErrorResponseBody {
  message?: string | string[];
  error?: string;
}

const toMessage = (response: string | object): string | string[] => {
  if (typeof response === 'string') {
    return response;
  }

  const responseBody = response as ErrorResponseBody;
  return responseBody.message ?? responseBody.error ?? '요청 처리 중 오류가 발생했습니다.';
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const statusCode = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse = exception instanceof HttpException ? exception.getResponse() : '서버 내부 오류가 발생했습니다.';

    response.status(statusCode).json({
      success: false,
      statusCode,
      message: toMessage(exceptionResponse),
      path: request.url,
      timestamp: new Date().toISOString()
    });
  }
}
